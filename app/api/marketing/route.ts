import { MARKETING_PATIENCE, MARKETING_ROUTES, type Route } from "@/lib/models";
import { anyProviderConfigured, openChatStream, type ChatMsg } from "@/lib/gateway";
import { groundingBlock, nothingFoundNote, publicUrl, readPages, readSite, searchConfigured, toCitations, webSearch, type SearchResult } from "@/lib/search";
import { isDrafting, searchPlan } from "@/lib/freshness";
import { callerTimeZone, clientIp, makeThrottle } from "@/lib/request";
import { resolveCaller } from "@/lib/account";
import { consume } from "@/lib/quota";
import { METERED } from "@/lib/plans";
import { mostlyIn, replyNotes, strayScript } from "@/lib/language";
import {
  GOALS, LANGUAGES, REEL_LENGTHS, REEL_STYLES, adsCopy, claimsIn, factsOf, googleReady, parseAds, parseBrief, parseClaims,
  list, obj, parsePlan, parseScript, planCopy, readJson, str, scriptCopy, scriptFits,
  type AdPack, type Business, type Step,
} from "@/lib/marketing";
import { answered, answersText, findLeak, hidePrivate, parseHealth, parseTopics, parseTrends, parseVoices, topicText, type Answers, type Trends } from "@/lib/marketingLearn";
import { citedLines, claimsOf, corrected, findingsText, names, parsePath, parseTalk, readFindings, sellsInIndia, withoutSelf } from "@/lib/marketingPath";
import { topicTrends } from "@/lib/pageviews";
import { adsConfigured, findAds, siteOf } from "@/lib/adsearch";
import { readSeen } from "@/lib/marketingAds";
import { compare, finished, judge, madeUpFigures, parseReview, parseRivals, readRows, resultsTable, seenText, type Turn } from "@/lib/marketingHead";
import {
  adsPrompt, askSystem, brandPrompt, checkPrompt, healthPrompt, moneyNote, planPrompt, researchPrompt, resultsPrompt, rivalsPrompt, scriptPrompt,
  checkPathPrompt, pathPrompt, searchPrompt, talkPrompt, topicsPrompt, trendsPrompt, voicesPrompt,
} from "@/lib/marketingPrompts";

/* Orbit Marketing: one small job per request (read the brand, study the market, trends,
   customers or competitors, write ads, a reel or a plan, review results, answer), so each fits the free models' per-minute limits. */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const tooMany = makeThrottle(15, 60_000);
// Reading a page and researching a market spend the small monthly web-search allowance.
const tooManyLookups = makeThrottle(14, 10 * 60_000);
const LOOKS: Step[] = ["lookup", "brand", "research", "trends"];
// Ad lookups are the scarcest: about 250 a month on the free plan, up to 5 for one competitor.
const tooManyAds = makeThrottle(6, 60 * 60_000);

// Where buyers talk to each other, rather than being talked to.
const FORUMS = ["reddit.com", "quora.com", "mouthshut.com", "trustpilot.com", "tripadvisor.in", "tripadvisor.com", "play.google.com"];
// Lists and social networks: useful to read, but not a competitor's own site.
const NOT_A_SHOP = /(^|\.)(justdial|indiamart|tripadvisor|zomato|swiggy|sulekha|magicpin|facebook|instagram|youtube|linkedin|reddit|quora|wikipedia|medium|pinterest|amazon|flipkart|yelp|twitter|x|threads|blogspot|wordpress|slideshare|scribd|glassdoor|naukri|collegedunia|shiksha)\.[a-z.]+$/i;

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
  prompt: { system: string; user: string; before?: Turn[] },
  read: (raw: string, lastTry: boolean) => T | null,
  deadline: number,
): Promise<T | null> {
  const messages: ChatMsg[] = [{ role: "system", content: prompt.system }, ...(prompt.before ?? []), { role: "user", content: prompt.user }];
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
    raw = raw.replace(/【(\d+)[^】\n]*】/g, "[$1]"); // one model's way of citing [1]
    routes = routes.filter((r) => r !== opened.route);
    const lastTry = !routes.length || tries === 2 || Date.now() > deadline - 12_000;
    const value = !lastTry && strayScript(raw, `${prompt.system}\n${prompt.user}`) ? null : read(raw, lastTry);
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
    if (raw.length > 40_000) return fail(400, "That's too much text to send at once.");
    body = JSON.parse(raw) as Record<string, unknown>;
    if (!body || typeof body !== "object") return fail(400, "Invalid request.");
  } catch {
    return fail(400, "Invalid request.");
  }

  const step = body.step as Step;
  const b = readBusiness(body.business);
  const brief = text(body.brief, 3_000);
  const research = text(body.research, 3_500);
  const learned = text(body.learned, 5_500);
  if (!b.name) return fail(400, "Add your business name first.");
  // Pages the owner confirmed are about them.
  const picked = list(body.pages).map(obj).map((p) => ({ url: publicUrl(text(p.url, 600)) ?? "", snippet: text(p.snippet, 800) })).filter((p) => p.url).slice(0, 4);
  if (step !== "lookup" && (step === "brand" ? !b.sells && !b.website && !picked.length : !brief)) return fail(400, "Tell Orbit what you sell, or add your website.");
  if (!anyProviderConfigured()) return fail(503, "Orbit isn't connected to an AI model on this server yet, so it can't write this.");
  if (LOOKS.includes(step) && tooManyLookups(ip)) {
    return fail(429, "You've read a lot of brands just now. Please try again in about 10 minutes.");
  }
  if (METERED) {
    const { userId, plan } = await resolveCaller();
    const q = await consume({ userId, ip, plan });
    if (!q.ok) return fail(429, `You've used all ${q.limit} messages for today. It resets at midnight UTC.`);
  }

  const busy = () => fail(502, "Orbit couldn't finish this just now. Please try again in a moment.");

  if (step === "lookup") {
    if (!searchConfigured()) return fail(503, "Web search isn't connected on this server. Write a line about what you sell, and Orbit will work from that.");
    const found = usable(await webSearch(`${b.name} ${b.place}`.trim(), { maxResults: 8 }), null).filter((r) => names(r, b.name));
    return reply(200, { found: found.slice(0, 6).map((r) => ({ title: r.title, url: r.url, snippet: r.snippet.replace(/\s+/g, " ") })) });
  }

  if (step === "brand") {
    const url = b.website ? publicUrl(b.website) : null;
    const site = url ? await readSite(url) : { text: "", pages: 0 };
    const opened = picked.length ? await readPages(picked.map((p) => p.url), 3_000) : [];
    // Social and listing pages often refuse to open; what the search showed of them still counts.
    const others = picked.map((p) => ({ url: p.url, text: opened.find((o) => o.url.replace(/\/$/, "") === p.url.replace(/\/$/, ""))?.text || p.snippet })).filter((p) => p.text);
    const page = [site.text, ...others.map((p) => `Page ${p.url}\n${p.text}`)].filter(Boolean).join("\n\n");
    // Without the page or a description there is nothing true to write a brief from.
    if (!page && !b.sells) return fail(422, "Orbit couldn't open that link. Write a line about what you sell, and it will work from that.");
    const said = `${page}\n${factsOf(b, "")}\n${b.budget}`;
    const made = await complete(
      brandPrompt(b, page),
      (raw, lastTry) => {
        const v = parseBrief(raw, b);
        return v && (lastTry || !madeUpFigures(v, said).length) ? v : null;
      },
      deadline,
    );
    return made ? reply(200, { brief: made, page: page ? "read" : b.website || picked.length ? "failed" : "none", pages: site.pages + others.length }) : busy();
  }

  const category = brief.match(/^\s*category\s*:\s*(.+)$/im)?.[1].replace(/not known yet\.?/i, "").trim().slice(0, 80) || b.sells.slice(0, 80);
  // Where there is no stated place: India for Hindi, Hinglish and rupee prices, otherwise where they are.
  const here = b.language === "english" && !sellsInIndia(b.website, `${brief} ${b.place}`) ? req.headers.get("x-vercel-ip-country") || "IN" : "IN";
  const country = new Intl.DisplayNames(["en"], { type: "region" }).of(here) ?? "India";
  const year = new Date().toLocaleDateString("en", { year: "numeric", timeZone: callerTimeZone(req) });
  const own = b.website ? publicUrl(b.website) : null;
  const numbered = (results: SearchResult[]) => results.map((r, i) => `[${i + 1}] ${r.title}\n${r.url}\n${r.snippet}`).join("\n\n");

  if (step === "research") {
    if (!searchConfigured()) return fail(503, "Web search isn't connected on this server, so Orbit can't research your market.");
    const place = b.place || country;
    const [sellers, buyers] = await Promise.all([
      webSearch(`best ${category} in ${place} price reviews`, { maxResults: 6 }),
      webSearch(`buying ${category} ${country} my experience disappointed or worth it`, { maxResults: 8, sites: FORUMS }),
    ]);
    // Read competitors' own sites in full: what they really offer, at what price.
    const shops = usable(sellers, own).filter((r) => {
      const u = new URL(r.url);
      return !NOT_A_SHOP.test(u.hostname) && u.pathname.split("/").filter(Boolean).length <= 2 && !/\b(best|top|list|guide|\d+)\b/i.test(`${r.title} ${u.pathname.replace(/[-_/]/g, " ")}`);
    }).slice(0, 3);
    const same = (a: string, z: string) => a.replace(/\/$/, "") === z.replace(/\/$/, "");
    const [read, talk, general] = await Promise.all([
      readPages(shops.map((r) => r.url), 1_800, 9_000),
      // A search result shows a few lines of a discussion; the first three are read further.
      readPages(buyers.slice(0, 3).map((r) => r.url), 3_500, 9_000).then((full) => {
        const threads = buyers.map((r) => ({ ...r, snippet: [r.snippet, full.find((p) => same(p.url, r.url))?.text].filter(Boolean).join("\n") }));
        return buyers.length ? complete(talkPrompt(b, brief, numbered(threads)), (raw) => parseTalk(raw, threads, b.name), Math.min(deadline, Date.now() + 18_000)) : [];
      }),
      buyers.length < 3 ? webSearch(`what customers want when choosing ${category} in ${place} ${year}`, { maxResults: 4 }) : [],
    ]);
    const results = usable([...sellers, ...buyers.slice(0, 4), ...general], own)
      .map((r) => ({ ...r, snippet: read.find((p) => same(p.url, r.url))?.text ?? r.snippet }));
    if (!results.length) {
      return fail(502, "Orbit searched but found nothing useful about your market. Try again, or make Category in the brief simpler. You can also skip this step.");
    }
    const seen = `${numbered(results)}\n${factsOf(b, brief)}`;
    const made = await complete(
      researchPrompt(b, brief, numbered(results)),
      (raw, lastTry) => {
        const v = raw.trim().length > 200 ? finished(raw, lastTry) : null;
        // A study that doesn't say where its facts are from can't be built on.
        return v && (lastTry || (mostlyIn(v, b.language) && !madeUpFigures(v, seen, true).length && citedLines(v, toCitations(results)).length >= 3)) ? withoutSelf(v, b.name) : null;
      },
      deadline,
    );
    return made ? reply(200, { research: made, sources: toCitations(results), talk: talk ?? [], read: read.length, shops: [...new Set(shops.map((r) => siteOf(r.url)))] }) : busy();
  }

  if (step === "findads") {
    if (!adsConfigured()) return fail(503, "Orbit can't look up Google ads on this server yet. You can still open the ad libraries and paste the ads below.");
    const asked = [...new Set(list(body.queries).map((q) => text(q, 200)).filter((q) => q.length >= 2))].slice(0, 2);
    if (!asked.length) return fail(400, "Type your competitor's website or name first.");
    const social = asked.map(siteOf).find((s) => s && NOT_A_SHOP.test(s));
    if (social) return fail(400, `Google would show ${social}'s own ads for that link. Type the competitor's own website, or just their name.`);
    if (tooManyAds(ip)) return fail(429, "You've looked up a lot of ads just now. Please try again in about an hour.");
    const got = await Promise.all(asked.map((q) => findAds(q, { india: here === "IN", reads: asked.length > 1 ? 2 : 4 })));
    const looks = got.flatMap((g) => ("look" in g ? [g.look] : []));
    if (looks.length) return reply(200, { looks });
    return got.some((g) => "miss" in g && g.miss === "quota")
      ? fail(503, "Orbit has used up its ad lookups for now. You can still open the ad libraries and paste the ads below.")
      : fail(502, "Orbit couldn't reach Google's ad list just now. Please try again in a moment.");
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
      adsPrompt(b, brief, research, learned),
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
      scriptPrompt(b, brief, research, seconds, style, learned),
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
      planPrompt(b, brief, research, learned),
      (raw, lastTry) => {
        const p = parsePlan(raw);
        return p && (lastTry || (p.split.length >= 2 && p.days.length === 7 && p.measure.length >= 2 && !!p.focus && p.weeks?.length === 3 && mostlyIn([...p.days.map((d) => d.task), ...p.weeks.map((w) => w.work)].join("\n"), b.language))) ? p : null;
      },
      deadline,
    );
    return made ? reply(200, { plan: made, claims: await claims(planCopy(made)) }) : busy();
  }

  if (step === "path") {
    const findings = readFindings(body.findings);
    if (findings.length < 2) return fail(400, "Orbit needs something to go on first. Run the market research, trends or health check.");
    const found = findingsText(findings);
    const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: callerTimeZone(req) });
    const material = [found, today, factsOf(b, brief), b.budget].join("\n");
    const made = await complete(
      pathPrompt(b, brief, found, today, text(body.done, 800)),
      (raw, lastTry) => {
        const p = parsePath(raw, findings, material);
        return p && (lastTry || (p.steps.length >= 3 && p.ideas.length >= 5 && [p.opening, ...p.steps.map((s) => `${s.how}\n${s.why}`), p.ideas.map((x) => x.text).join("\n")].every((x) => mostlyIn(x, b.language)))) ? p : null;
      },
      deadline,
    );
    if (!made) return busy();
    // Best effort: without the second look, the evidence still stands next to every step.
    const until = Math.min(deadline, Date.now() + 15_000);
    const checked = until - Date.now() < 5_000 ? null : await complete(
      checkPathPrompt(b, claimsOf(made), found),
      (raw, lastTry) => {
        const p = corrected(made, raw, material);
        return p && (lastTry || mostlyIn(claimsOf(p).map((c) => c.text).join("\n"), b.language)) ? p : null;
      },
      until,
    );
    return reply(200, { path: checked ?? made });
  }

  if (step === "health") {
    const given = (body.answers && typeof body.answers === "object" ? body.answers : {}) as Answers;
    if (!answered(given)) return fail(400, "Answer all five questions first.");
    const made = await complete(
      healthPrompt(b, brief, findLeak(given), answersText(given)),
      (raw, lastTry) => {
        const h = parseHealth(raw, given);
        return h && (lastTry || (!!h.sign && mostlyIn(`${h.why}\n${h.step}`, b.language))) ? h : null;
      },
      deadline,
    );
    return made ? reply(200, { health: made, claims: await claims(made.message) }) : busy();
  }

  if (step === "voices") {
    const pasted = hidePrivate(text(body.pasted, 9_000));
    if (pasted.length < 40) return fail(400, "Paste a few reviews or messages first.");
    const made = await complete(
      voicesPrompt(b, brief, pasted),
      (raw, lastTry) => {
        const v = parseVoices(raw, pasted);
        return v && (lastTry || (v.words.length > 0 && v.ideas.length >= 2 && mostlyIn([...v.ideas, ...v.moments.map((m) => m.moment)].join("\n"), b.language))) ? v : null;
      },
      deadline,
    );
    if (made && !made.words.length) return fail(422, "Orbit couldn't find any customer words in that. Paste what customers wrote, not only your own replies.");
    return made ? reply(200, { voices: made }) : busy();
  }

  if (step === "trends") {
    const [picked, news] = await Promise.all([
      complete(topicsPrompt(b, brief), parseTopics, Math.min(deadline, Date.now() + 18_000)),
      searchConfigured() ? webSearch(`${category} market trends ${country} ${year}`, { maxResults: 5 }) : [],
    ]);
    const topics = picked ? await topicTrends(picked.topics) : [];
    const results = usable(news, own);
    if (!topics.length && !results.length) return fail(502, "Orbit couldn't get any trend data just now. Please try again in a moment.");
    const numbers = topics.map((t) => topicText(t)).join("\n");
    const found = numbered(results);
    const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: callerTimeZone(req) });
    const material = [numbers, found, today, factsOf(b, brief), b.budget].join("\n");
    const made = await complete(
      trendsPrompt(b, brief, today, numbers, found),
      (raw, lastTry) => {
        const t = parseTrends(raw, material, results.map((r) => `${r.title}\n${r.snippet}`));
        return t && (lastTry || ((!topics.length || !!t.season) && [`${t.season}\n${t.now}`, ...t.rising.map((r) => r.text)].every((x) => mostlyIn(x, b.language)))) ? t : null;
      },
      deadline,
    );
    // With no busy season in the numbers, "prepare for" would be a guess.
    const trends: Trends | null = made && { ...made, later: topics.some((t) => t.peaks.length) ? made.later : "", topics, search: picked?.search || category, sources: toCitations(results) };
    return trends ? reply(200, { trends }) : busy();
  }

  if (step === "rivals") {
    const pasted = text(body.pasted, 9_000);
    const seen = readSeen(body.seen).map((a) => ({ ...a, india: here === "IN" }));
    if (pasted.length < 40 && !seen.length) return fail(400, "Paste the text of at least one competitor ad first.");
    const made = await complete(
      rivalsPrompt(b, brief, pasted, seenText(seen)),
      (raw, lastTry) => {
        const r = parseRivals(raw, pasted, new Date(), seen);
        return r && (lastTry || (r.ads.length > 0 && r.gaps.length > 0 && r.ideas.length >= 2)) ? r : null;
      },
      deadline,
    );
    if (made && !made.ads.length) return fail(422, "Orbit couldn't find any ads in that text. Copy the ad's own words, not just the page name.");
    return made ? reply(200, { rivals: made }) : busy();
  }

  if (step === "results") {
    const rows = readRows(body.rows);
    if (!rows.length) return fail(400, "Fill in at least one ad with how much you spent on it.");
    const keep = Number(body.keep);
    const before = (body.before && typeof body.before === "object" ? body.before : {}) as { date?: unknown; rows?: unknown };
    const date = text(before.date, 10);
    const sums = judge(rows, Number.isFinite(keep) && keep > 0 ? Math.min(keep, 1e9) : 0);
    const judged = { ...sums, since: /^20\d\d-[01]\d-[0-3]\d$/.test(date) ? compare({ date, rows: readRows(before.rows) }, rows) : null };
    const table = resultsTable(judged);
    // Prices and the budget are fair to mention; any other large figure would be made up.
    const allowed = [table, factsOf(b, brief), b.budget, learned].join("\n");
    const made = await complete(
      resultsPrompt(b, brief, table, learned),
      (raw, lastTry) => {
        const r = parseReview(raw, allowed);
        return r && (lastTry || (r.next.length >= 3 && !madeUpFigures(raw, allowed).length && mostlyIn([r.summary, ...r.next].join("\n"), b.language))) ? r : null;
      },
      deadline,
    );
    return made ? reply(200, { results: { ...judged, ...made } }) : busy();
  }

  if (step === "ask") {
    const turns: Turn[] = (Array.isArray(body.turns) ? body.turns : []).slice(-9)
      .map((t) => ({ role: t?.role === "assistant" ? "assistant" as const : "user" as const, content: text(t?.content, 2_500) }))
      .filter((t) => t.content);
    const question = turns.at(-1);
    if (question?.role !== "user") return fail(400, "Type a question first.");
    // Search only when the answer changes over time, and within the same small allowance.
    const timeZone = callerTimeZone(req);
    const drafting = isDrafting(question.content);
    let look = searchConfigured() ? searchPlan(turns, { always: false, timeZone }) : null;
    let chosen = false;
    if (!look && !drafting && searchConfigured() && question.content.length >= 15) {
      // The words alone don't say it needs the web, so ask: a marketing question often does.
      const picked = await complete(searchPrompt(b, brief, question.content), (raw) => { const j = readJson(raw); return j && { words: str(j.search, 120) }; }, Date.now() + 9_000);
      if (picked?.words) { look = { query: picked.words }; chosen = true; }
    }
    const found = look && !tooManyLookups(ip) ? await webSearch(look.query, { maxResults: 5, site: look.site }) : [];
    if (chosen && !found.length) look = null; // Orbit's own idea, so nothing to apologise for
    const notes = moneyNote(question.content) + (look ? (found.length ? groundingBlock(look.query, found) : nothingFoundNote(look.site)) : "") +
      replyNotes(question.content, { timeZone, searched: !!look, drafting });
    const made = await complete(
      { system: askSystem(b, brief, research, learned, text(body.made, 3_000), notes), user: question.content, before: turns.slice(0, -1) },
      finished,
      deadline,
    );
    return made ? reply(200, { answer: made, sources: toCitations(found) }) : busy();
  }

  return fail(400, "Unknown step.");
}

/** One entry per page, leaving out the owner's own site (it isn't a competitor) and the search
 *  provider's internal pages (people can't check those). */
function usable(results: SearchResult[], own: string | null): SearchResult[] {
  const bare = (u: string) => new URL(u).hostname.replace(/^www\./, "");
  const theirs = (u: string) => !!own && (bare(u) === bare(own) || bare(u).endsWith(`.${bare(own)}`));
  const seen = new Set<string>();
  return results.filter((r) => {
    const page = r.url.replace(/[?#].*$/, "").replace(/\/$/, "");
    if (seen.has(page) || bare(r.url) === "tavily.com" || theirs(r.url)) return false;
    seen.add(page);
    return true;
  });
}
