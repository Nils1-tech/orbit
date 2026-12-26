import { NextRequest } from "next/server";
import { getMode, personalizationBlock } from "@/lib/modes";
import { getEffort, DEFAULT_EFFORT, codeRoutes } from "@/lib/models";
import { openChatStream, streamMock, anyProviderConfigured, type ChatMsg } from "@/lib/gateway";
import { replyNotes } from "@/lib/language";
import { instantReply } from "@/lib/router";
import { trimHistory, STYLE_VERBOSE, type WireMsg } from "@/lib/context";
import { messagesTokens } from "@/lib/tokens";
import { resolveCaller } from "@/lib/account";
import { consume } from "@/lib/quota";
import { effortAllowed, METERED } from "@/lib/plans";
import { searchConfigured, webSearch, toCitations, groundingBlock, nothingFoundNote } from "@/lib/search";
import { isDrafting, searchPlan } from "@/lib/freshness";
import type { ChatRequest, Citation } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Research mode runs a web search before the model, so give the function headroom
// (Vercel clamps this to the plan's max; harmless where the limit is lower).
export const maxDuration = 60;

// Guardrails (architect: validate size, limit output, throttle abuse).
// Absolute ceiling; the per-plan conversation cap (plans.ts) is enforced below.
const MAX_MESSAGES = 120;
const MAX_CHARS_PER_MSG = 12_000;
const MAX_TOTAL_CHARS = 48_000;

// Best-effort in-memory throttle. A durable per-user quota arrives with accounts (Phase 3).
const WINDOW_MS = 60_000;
const MAX_REQ_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

function throttled(ip: string): boolean {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > MAX_REQ_PER_WINDOW;
}

function bad(status: number, message: string) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Header-safe: headers must be latin-1; encode anything else. */
function h(value: string): string {
  return encodeURIComponent(value);
}

/** The caller's time zone, so "today" is right for them. Vercel sets this header. */
function callerTimeZone(req: NextRequest): string {
  const tz = req.headers.get("x-vercel-ip-timezone") || "UTC";
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

export async function POST(req: NextRequest) {
  // Leave a few seconds of maxDuration to close the reply cleanly.
  const deadline = Date.now() + (maxDuration - 6) * 1000;
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "anon";
  if (throttled(ip)) return bad(429, "Too many requests. Please slow down for a moment.");

  let body: ChatRequest;
  try {
    body = (await req.json()) as ChatRequest;
  } catch {
    return bad(400, "Invalid request body.");
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (messages.length === 0) return bad(400, "No messages provided.");
  if (messages.length > MAX_MESSAGES) return bad(400, "This conversation is too long.");

  let total = 0;
  for (const m of messages) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string")
      return bad(400, "Malformed message in conversation.");
    if (m.content.length > MAX_CHARS_PER_MSG) return bad(400, "A message is too long.");
    total += m.content.length;
  }
  if (total > MAX_TOTAL_CHARS) return bad(400, "This conversation is too large to send.");

  const mode = getMode(body.mode);
  const tier = getEffort(body.effort || DEFAULT_EFFORT);
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const encoder = new TextEncoder();

  // --- No-waste guard: pure greetings answered instantly, no model call ---
  // (Still a win at every effort level — a "hi" never needs a big model.)
  const canned = instantReply(lastUser);
  if (canned) {
    const saved = messagesTokens(messages); // we avoided sending the whole thread
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(canned));
        controller.close();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Orbit-Mock": "0",
        "X-Orbit-Model": h("Orbit · instant"),
        "X-Orbit-Reason": h("Answered instantly — no tokens spent"),
        "X-Orbit-Saved": String(saved),
      },
    });
  }

  // --- Plan gating + daily quota (freemium) ---
  // Resolve who's calling and their plan. Greetings above are free and never
  // reach here; sample mode (no provider key) is not metered.
  const { userId, plan } = await resolveCaller();

  if (messages.length > plan.maxConversationMessages) {
    return bad(
      400,
      `This conversation is too long for the ${plan.name} plan. Start a new chat, or upgrade to Pro for longer conversations.`,
    );
  }

  if (METERED && !effortAllowed(plan, tier.id)) {
    return bad(
      403,
      `The ${tier.name} effort level is a Pro feature. Upgrade to unlock it, or pick a lower level.`,
    );
  }

  const providerOn = anyProviderConfigured();
  // Free-for-all launch: limit OFF (METERED=false). limit:0 tells the UI "no limit,
  // hide the meter". The per-IP throttle above still guards against abuse. When the
  // owner flips METERED back on, the daily cap is enforced again — nothing else changes.
  let quota = { used: 0, limit: 0, remaining: 0 };
  if (providerOn && METERED) {
    const q = await consume({ userId, ip, plan });
    if (!q.ok) {
      return bad(
        429,
        `You've used all ${q.limit} messages for today on the ${plan.name} plan. It resets at midnight UTC — or upgrade to Pro for more.`,
      );
    }
    quota = { used: q.used, limit: q.limit, remaining: q.remaining };
  }

  // --- Web search: always in Research, only for time-sensitive questions in Everyday ---
  // Only real retrieved pages become citations. If a search finds nothing, the model is told
  // to say so rather than answer from memory as if it had checked.
  const timeZone = callerTimeZone(req);
  let citations: Citation[] = [];
  let groundNote = "";
  let searchHits: number | null = null; // null = no search was needed
  const webPlan =
    providerOn && mode.search !== "never" && searchConfigured()
      ? searchPlan(messages, { always: mode.search === "always", timeZone })
      : null;
  if (webPlan) {
    const results = await webSearch(webPlan.query, { maxResults: 4, site: webPlan.site });
    citations = toCitations(results);
    searchHits = results.length;
    groundNote =
      "\n\n" + (results.length ? groundingBlock(webPlan.query, results) : nothingFoundNote(webPlan.site));
  }

  // --- Smart memory: trim history to a token budget before sending ---
  const history: WireMsg[] = messages.map((m) => ({ role: m.role, content: m.content }));
  const trim = trimHistory(history);

  // --- Personalisation: who Orbit is talking to (user's own "about me", optional) ---
  // Sanitised + length-capped inside personalizationBlock; "" when nothing is set.
  const personal = personalizationBlock(body.profile);

  // Today's date and the language to answer in. Goes last, where models follow it best.
  const notes = replyNotes(lastUser, { timeZone, searched: !!webPlan, drafting: mode.id === "everyday" && isDrafting(lastUser) });

  // --- Natural length by default (persona governs it); only nudge on Expand ---
  const systemText = mode.system + (body.verbose ? STYLE_VERBOSE : "") + personal + groundNote + notes;
  const chatMessages: ChatMsg[] = [
    { role: "system", content: systemText },
    ...trim.messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  // Only count REAL savings (smart-memory history trimming) — honest, not estimated.
  const savedTokens = trim.savedTokens;

  // --- Orbit picks the strongest AVAILABLE model for this effort level ---
  // (gateway falls through missing keys / stale ids / rate limits to the next route).
  const routes = mode.id === "code" ? codeRoutes(tier) : tier.routes;
  const openOpts = { patience: tier.patience, deadline };
  let opened = await openChatStream(routes, chatMessages, openOpts);

  // If a GROUNDED prompt couldn't be answered by any route, the extra web-results block may
  // have pushed a free model over its limit — retry once without it. That answer doesn't use
  // the web results, so it must not show them as its sources.
  if (opened.kind === "error" && citations.length) {
    const plain: ChatMsg[] = [
      { role: "system", content: mode.system + (body.verbose ? STYLE_VERBOSE : "") + personal + "\n\n" + nothingFoundNote() + notes },
      ...trim.messages.map((m) => ({ role: m.role, content: m.content })),
    ];
    const retry = await openChatStream(routes, plain, openOpts);
    if (retry.kind === "stream") {
      opened = retry;
      citations = [];
    }
  }

  if (opened.kind === "error") {
    // Surfaced for debugging (Vercel logs + X-Orbit-Error header); users see a clean message.
    console.error("[orbit] model unreachable:", opened.message);
  }

  let isMock = false;
  // The user-facing label NEVER names the underlying model — it's all "Orbit".
  const brand = `Orbit · ${tier.name}`;
  let modelLabel: string;
  let gen: AsyncGenerator<string>;
  if (opened.kind === "nokey") {
    isMock = true;
    modelLabel = "Orbit · sample (not connected)";
    gen = streamMock();
  } else if (opened.kind === "error") {
    modelLabel = `${brand} · reconnecting`;
    gen = (async function* () {
      yield `Orbit couldn't reach a model just now. Please try again in a moment, or switch the effort level.`;
    })();
  } else {
    modelLabel = brand;
    gen = opened.stream;
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of gen) controller.enqueue(encoder.encode(chunk));
      } catch {
        controller.enqueue(
          encoder.encode(`\n\n[Orbit lost the connection mid-reply. Please try again.]`),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Orbit-Mock": isMock ? "1" : "0",
      "X-Orbit-Model": h(modelLabel),
      "X-Orbit-Reason": h(mode.search === "auto" && citations.length ? "Checked the web" : ""),
      "X-Orbit-Saved": String(Math.max(0, savedTokens)),
      "X-Orbit-Plan": plan.id,
      "X-Orbit-Used": String(quota.used),
      "X-Orbit-Limit": String(quota.limit),
      "X-Orbit-Remaining": String(quota.remaining),
      "X-Orbit-Citations": h(JSON.stringify(citations)),
      // Which position in the level's list answered, e.g. "0:404 1:ok". No model names.
      "X-Orbit-Attempts": opened.attempts.join(" "),
      // Pages found: empty = didn't search, 0 = searched and found nothing usable.
      "X-Orbit-Search": searchHits === null ? "" : String(searchHits),
      "X-Orbit-Error": h(opened.kind === "error" ? opened.message : ""),
    },
  });
}
