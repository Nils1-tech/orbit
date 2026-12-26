import { MARKETING_PATIENCE, MARKETING_ROUTES, type Route } from "@/lib/models";
import { anyProviderConfigured, openChatStream, type ChatMsg } from "@/lib/gateway";
import { publicUrl, readPage, searchConfigured, toCitations, webSearch, type SearchResult } from "@/lib/search";
import { callerTimeZone, clientIp, makeThrottle } from "@/lib/request";
import { resolveCaller } from "@/lib/account";
import { consume } from "@/lib/quota";
import { METERED } from "@/lib/plans";
import { mostlyIn, strayScript } from "@/lib/language";
import {
  GOALS, LANGUAGES, REEL_LENGTHS, REEL_STYLES, adsCopy, claimsIn, googleReady, parseAds, parseBrief, parseClaims,
  parsePlan, parseScript, planCopy, scriptCopy, scriptFits,
  type AdPack, type Business, type Step,
} from "@/lib/marketing";
import { adsPrompt, brandPrompt, checkPrompt, planPrompt, researchPrompt, scriptPrompt } from "@/lib/marketingPrompts";

/* Orbit Marketing: one small job per request (read the brand, study the market, write ads,
   a reel script or a week's plan), so each fits the free models' per-minute limits. */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const tooMany = makeThrottle(15, 60_000);
// Reading a page and researching a market spend the small monthly web-search allowance.
const tooManyLookups = makeThrottle(10, 10 * 60_000);

const reply = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (status: number, error: string) => reply(status, { error });

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function readBusiness(v: unknown): Business {
  const b = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const budget = Number(b.budget);
  return {
    name: text(b.name, 80), website: text(b.website, 300), sells: text(b.sells, 800), customers: text(b.customers, 300),
    place: text(b.place, 120), goal: GOALS.find((g) => g === b.goal) ?? GOALS[0], offer: text(b.offer, 300),
    budget: Number.isFinite(budget) && budget > 0 ? Math.min(Math.round(budget), 1_000_000_000) : 0,
    language: LANGUAGES.find((l) => l.id === b.language)?.id ?? "hinglish",
  };
}

/** Ask for one complete answer. If a model replies with something `read` can't use, the next
 *  model gets a turn; `read` may accept less on the last try. */
async function complete<T>(
  prompt: { system: string; user: string },
  read: (raw: string, lastTry: boolean) => T | null,
  deadline: number,
): Promise<T | null> {
  const messages: ChatMsg[] = [{ role: "system", content: prompt.system }, { role: "user", content: prompt.user }];
  let routes: Route[] = MARKETING_ROUTES;
  for (let tries = 0; tries < 3 && routes.length && Date.now() < deadline; tries++) {
    const opened = await openChatStream(routes, messages, { patience: MARKETING_PATIENCE, deadline });
    if (opened.kind !== "stream") {
      if (opened.kind === "error") console.error("[orbit] marketing: no model answered:", opened.message);
      return null;
    }
    let raw = "";
    try {
      for await (const chunk of opened.stream) {
        raw += chunk;
        if (Date.now() > deadline) break;
      }
    } catch {
      /* use what arrived, if it is usable */
    }
    routes = routes.filter((r) => r !== opened.route);
    const lastTry = !routes.length || tries === 2 || Date.now() > deadline - 12_000;
    const value = !lastTry && strayScript(raw, prompt.user) ? null : read(raw, lastTry);
    if (value) return value;
    console.warn(`[orbit] marketing: unusable reply (${raw.length} chars), trying another model`);
  }
  return null;
}

export async function POST(req: Request) {
  const deadline = Date.now() + (maxDuration - 6) * 1000;
  const ip = clientIp(req);
  if (tooMany(ip)) return fail(429, "That's a lot at once. Please wait a minute and try again.");

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 20_000) return fail(400, "That's too much text to send at once.");
    body = JSON.parse(raw) as Record<string, unknown>;
    if (!body || typeof body !== "object") return fail(400, "Invalid request.");
  } catch {
    return fail(400, "Invalid request.");
  }

  const step = body.step as Step;
  const b = readBusiness(body.business);
  const brief = text(body.brief, 3_000);
  const research = text(body.research, 3_500);
  if (!b.name) return fail(400, "Add your business name first.");
  if (step === "brand" ? !b.sells && !b.website : !brief) return fail(400, "Tell Orbit what you sell, or add your website.");
  if (!anyProviderConfigured()) return fail(503, "Orbit isn't connected to an AI model on this server yet, so it can't write this.");
  if ((step === "brand" || step === "research") && tooManyLookups(ip)) {
    return fail(429, "You've read a lot of brands just now. Please try again in about 10 minutes.");
  }
  if (METERED) {
    const { userId, plan } = await resolveCaller();
    const q = await consume({ userId, ip, plan });
    if (!q.ok) return fail(429, `You've used all ${q.limit} messages for today. It resets at midnight UTC.`);
  }

  const busy = () => fail(502, "Orbit couldn't finish this just now. Please try again in a moment.");

  if (step === "brand") {
    const url = b.website ? publicUrl(b.website) : null;
    const page = url ? await readPage(url) : "";
    // Without the page or a description there is nothing true to write a brief from.
    if (!page && !b.sells) return fail(422, "Orbit couldn't open that link. Write a line about what you sell, and it will work from that.");
    const made = await complete(brandPrompt(b, page), (raw) => parseBrief(raw, b), deadline);
    return made ? reply(200, { brief: made, page: page ? "read" : b.website ? "failed" : "none" }) : busy();
  }

  if (step === "research") {
    if (!searchConfigured()) return fail(503, "Web search isn't connected on this server, so Orbit can't research your market.");
    const category = brief.match(/^\s*category\s*:\s*(.+)$/im)?.[1].replace(/not known yet\.?/i, "").trim().slice(0, 80) || b.sells.slice(0, 80);
    // Their stated place wins; otherwise India for Hindi and Hinglish, else where they are.
    const here = b.language === "english" ? req.headers.get("x-vercel-ip-country") || "IN" : "IN";
    const place = b.place || (new Intl.DisplayNames(["en"], { type: "region" }).of(here) ?? "India");
    const year = new Date().toLocaleDateString("en", { year: "numeric", timeZone: callerTimeZone(req) });
    const found = await Promise.all([
      webSearch(`best ${category} brands and shops in ${place}`, { maxResults: 5 }),
      webSearch(`what customers want when choosing ${category} in ${place} ${year}`, { maxResults: 4 }),
    ]);
    const own = b.website ? publicUrl(b.website) : null;
    const results = usable(found.flat(), own);
    if (!results.length) {
      return fail(502, "Orbit searched but found nothing useful about your market. Try again, or make Category in the brief simpler. You can also skip this step.");
    }
    const notes = results.map((r, i) => `[${i + 1}] ${r.title}\n${r.url}\n${r.snippet}`).join("\n\n");
    const made = await complete(
      researchPrompt(b, brief, notes),
      (raw, lastTry) => (raw.trim().length > 200 && (lastTry || mostlyIn(raw, b.language)) ? raw.trim() : null),
      deadline,
    );
    return made ? reply(200, { research: made, sources: toCitations(results) }) : busy();
  }

  /** What the copy claims that the owner never said. Best effort: the page also runs its own
   *  checks, so if this one fails the copy is still delivered. */
  const claims = async (copy: string): Promise<string[]> => {
    const until = Math.min(deadline, Date.now() + 14_000);
    if (!copy || until - Date.now() < 5_000) return [];
    return claimsIn((await complete(checkPrompt(b, brief, copy), parseClaims, until)) ?? [], copy);
  };

  if (step === "ads") {
    const made = await complete<AdPack>(
      adsPrompt(b, brief, research),
      (raw, lastTry) => {
        const pack = parseAds(raw);
        return pack && (lastTry || (pack.social.length >= 3 && googleReady(pack))) ? pack : null;
      },
      deadline,
    );
    return made ? reply(200, { ads: made, claims: await claims(adsCopy(made)) }) : busy();
  }

  if (step === "script") {
    const seconds = REEL_LENGTHS.find((n) => n === Number(body.seconds)) ?? 30;
    const style = REEL_STYLES.find((s) => s === body.style) ?? REEL_STYLES[0];
    const made = await complete(
      scriptPrompt(b, brief, research, seconds, style),
      (raw, lastTry) => {
        const s = parseScript(raw);
        return s && (lastTry || scriptFits(s, seconds)) ? s : null;
      },
      deadline,
    );
    return made ? reply(200, { script: made, claims: await claims(scriptCopy(made)) }) : busy();
  }

  if (step === "plan") {
    const made = await complete(
      planPrompt(b, brief, research),
      (raw, lastTry) => {
        const p = parsePlan(raw);
        return p && (lastTry || (p.split.length >= 2 && p.days.length === 7 && p.measure.length >= 2 && mostlyIn(p.days.map((d) => d.task).join("\n"), b.language))) ? p : null;
      },
      deadline,
    );
    return made ? reply(200, { plan: made, claims: await claims(planCopy(made)) }) : busy();
  }

  return fail(400, "Unknown step.");
}

/** One entry per page, leaving out the owner's own site (it isn't a competitor) and the search
 *  provider's internal pages (people can't check those). */
function usable(results: SearchResult[], own: string | null): SearchResult[] {
  const bare = (u: string) => new URL(u).hostname.replace(/^www\./, "");
  const seen = new Set<string>();
  return results.filter((r) => {
    const page = r.url.replace(/[?#].*$/, "").replace(/\/$/, "");
    if (seen.has(page) || bare(r.url) === "tavily.com" || (own && bare(r.url) === bare(own))) return false;
    seen.add(page);
    return true;
  });
}
