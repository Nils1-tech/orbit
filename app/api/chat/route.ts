import { NextRequest } from "next/server";
import { getMode, personalizationBlock } from "@/lib/modes";
import { getEffort, DEFAULT_EFFORT, CODE_ROUTES } from "@/lib/models";
import { openChatStream, streamMock, anyProviderConfigured, type ChatMsg } from "@/lib/gateway";
import { instantReply } from "@/lib/router";
import { trimHistory, STYLE_VERBOSE, type WireMsg } from "@/lib/context";
import { messagesTokens } from "@/lib/tokens";
import { resolveCaller } from "@/lib/account";
import { consume } from "@/lib/quota";
import { effortAllowed, METERED } from "@/lib/plans";
import { searchConfigured, runSearch, toCitations, groundingBlock } from "@/lib/search";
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

export async function POST(req: NextRequest) {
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

  // --- Research mode: ground the answer in real web results (honest citations) ---
  // Only when a model will actually answer and a search key is configured; on any
  // failure we fall back to a normal answer with no sources (never fabricated).
  let citations: Citation[] = [];
  let groundNote = "";
  // "ok" = searched; "failed" = a provider is set but didn't answer; "" = no search ran.
  let searchState = "";
  if (providerOn && mode.usesSearch && searchConfigured() && lastUser.trim()) {
    const { results, failed } = await runSearch(lastUser, 4);
    searchState = failed ? "failed" : "ok";
    if (results.length) {
      citations = toCitations(results);
      groundNote = "\n\n" + groundingBlock(lastUser, results);
    } else if (failed) {
      groundNote =
        "\n\nLive web search was unavailable for this question, so you have NO current web " +
        "sources. Say briefly that you couldn't check the web this time, answer from your own " +
        "knowledge, and do not cite or invent any sources.";
    }
  }

  // --- Smart memory: trim history to a token budget before sending ---
  const history: WireMsg[] = messages.map((m) => ({ role: m.role, content: m.content }));
  const trim = trimHistory(history);

  // --- Personalisation: who Orbit is talking to (user's own "about me", optional) ---
  // Sanitised + length-capped inside personalizationBlock; "" when nothing is set.
  const personal = personalizationBlock(body.profile);

  // --- Natural length by default (persona governs it); only nudge on Expand ---
  const systemText = mode.system + (body.verbose ? STYLE_VERBOSE : "") + personal + groundNote;
  const chatMessages: ChatMsg[] = [
    { role: "system", content: systemText },
    ...trim.messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  // Only count REAL savings (smart-memory history trimming) — honest, not estimated.
  const savedTokens = trim.savedTokens;

  // --- Orbit picks the strongest AVAILABLE model for this effort level ---
  // (gateway falls through missing keys / stale ids / rate limits to the next route).
  // Code mode leads with coding-strong models, then the effort tier as a safety net.
  const routes = mode.id === "code" ? [...CODE_ROUTES, ...tier.routes] : tier.routes;
  let opened = await openChatStream(routes, chatMessages);

  // If a GROUNDED (research) prompt couldn't be answered by any route, the extra
  // web-results block may have pushed a free model over its limit — retry once with
  // just the conversation so the user still gets an answer (real sources still shown).
  if (opened.kind === "error" && groundNote) {
    const plain: ChatMsg[] = [
      { role: "system", content: mode.system + (body.verbose ? STYLE_VERBOSE : "") + personal },
      ...trim.messages.map((m) => ({ role: m.role, content: m.content })),
    ];
    const retry = await openChatStream(routes, plain);
    if (retry.kind === "stream") opened = retry;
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
      "X-Orbit-Reason": h(""),
      "X-Orbit-Saved": String(Math.max(0, savedTokens)),
      "X-Orbit-Plan": plan.id,
      "X-Orbit-Used": String(quota.used),
      "X-Orbit-Limit": String(quota.limit),
      "X-Orbit-Remaining": String(quota.remaining),
      "X-Orbit-Citations": h(JSON.stringify(citations)),
      "X-Orbit-Search": searchState,
      "X-Orbit-Error": h(opened.kind === "error" ? opened.message : ""),
    },
  });
}
