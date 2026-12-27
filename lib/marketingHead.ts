/* Orbit Marketing, the "head of marketing" half: learning from competitors' ads and from the
   owner's own results. Shared by the page and the API. All sums and verdicts are plain code;
   the model only explains them. */

import { quoter, topicText, type Health, type Trends, type Voices, LEAKS } from "./marketingLearn";
import { adPage, kindName, shownFor, type SeenAd } from "./marketingAds";
import type { Path, Said } from "./marketingPath";
import { NUMBER, digits, flat, list, obj, readJson, str, unique, type AdPack, type MarketingPlan } from "./marketing";

/* ---------- Competitor ads ---------- */

export const AD_TYPES = ["Offer", "Problem and solution", "Product", "Lifestyle", "Customer proof", "Announcement"];

export type RivalAd = {
  who: string; hook: string; type: string; offer: string; cta: string; why: string; risk: string;
  /** Days since the ad's own "started running" date; null when the pasted text had none. */
  days: number | null;
  /** For an ad Orbit looked up on Google: what it is, when it was last shown, and its own page. */
  kind?: string; last?: string; link?: string;
};
/** How long an ad has run, as text; "" when nobody knows. */
export const ranFor = (a: RivalAd) => (a.last ? shownFor(a) : a.days === null ? "" : `running ${a.days} ${a.days === 1 ? "day" : "days"}`);
export type Rivals = { ads: RivalAd[]; common: string[]; gaps: string[]; ideas: string[] };

/** Whole days since a date like "12 Dec 2026" or "Dec 12, 2026"; null if there is none, or it's in the future. */
export function daysSince(text: string, now = new Date()): number | null {
  const found = text.match(/\b(\d{1,2}\s+[a-z]{3,9}\.?,?\s+\d{4}|[a-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})\b/i)?.[0];
  const at = found ? Date.parse(`${found.replace(/[.,]/g, "")} UTC`) : NaN;
  const days = Math.floor((now.getTime() - at) / 864e5);
  return Number.isFinite(days) && days >= 0 ? days : null;
}

/** The looked-up ads as the model reads them. */
export const seenText = (ads: SeenAd[]) => ads.map((a) => `Advertiser: ${a.who}\nKind: ${kindName(a.kind)}\n${a.kind === "video" ? "Title of the video" : "Words"}: ${a.words}`).join("\n\n");

/** The hook and the date must be in what the owner pasted or Orbit looked up, word for word: an
 *  ad nobody ran must never be shown as a competitor's. For a looked-up ad, who, when and where
 *  come from Google and not from the model. Longest-running first. */
export function parseRivals(text: string, pasted: string, now = new Date(), seen: (SeenAd & { india?: boolean })[] = []): Rivals | null {
  const j = readJson(text);
  if (!j || !Array.isArray(j.ads)) return null;
  const quoted = quoter(`${pasted}\n${seen.map((a) => `${a.who}\n${a.words}`).join("\n")}`);
  const found = (hook: string) => {
    const a = seen.find((x) => flat(x.words).includes(flat(hook)));
    return a && !flat(pasted).includes(flat(hook)) ? { who: a.who, days: a.days, kind: kindName(a.kind), last: a.last, link: adPage(a, a.india) } : null;
  };
  const ads = list(j.ads).map(obj).map((a): RivalAd => ({
    who: quoted(a.who, 80), hook: quoted(a.hook, 300), type: AD_TYPES.find((t) => flat(t) === flat(str(a.type))) ?? "Other",
    offer: str(a.offer, 160), cta: str(a.cta, 60), why: str(a.why, 300), risk: str(a.risk, 200),
    days: daysSince(quoted(a.started, 80), now),
  })).map((a) => (a.hook ? { ...a, ...found(a.hook) } : a)).filter((a, i, all) => a.hook && all.findIndex((x) => x.hook === a.hook) === i)
    .sort((a, b) => (b.days ?? -1) - (a.days ?? -1)).slice(0, 12);
  const lines = (v: unknown) => unique(list(v).map((x) => str(x, 300))).slice(0, 4);
  return { ads, common: lines(j.common), gaps: lines(j.gaps), ideas: lines(j.ideas) };
}

/* ---------- Results ---------- */

export type ResultRow = { name: string; spend: number; clicks: number; results: number; sales: number };
export type Verdict = "early" | "more" | "keep" | "change" | "loss" | "stop";
export type Judged = ResultRow & { perClick: number | null; perResult: number | null; back: number | null; profit?: number | null; verdict: Verdict };
export type Review = { rows: Judged[]; total: Omit<Judged, "verdict">; summary: string; why: string[]; next: string[]; test: string;
  /** What the owner keeps from one order before ad costs, if they said. */
  keep?: number;
  since?: Since | null;
};

/** One earlier check, kept so the next one can show which way things are going. */
export type Snapshot = { date: string; rows: ResultRow[] };
export type Since = { date: string; changes: { name: string; was: number; now: number; change: number }[] };

export const VERDICTS: Record<Verdict, { label: string; means: string }> = {
  early: { label: "Too early", means: "Fewer than 5 orders or leads and fewer than 100 clicks. Let it run before deciding." },
  more: { label: "Give it more", means: "The cheapest orders or leads you're getting." },
  keep: { label: "Keep running", means: "Doing its job." },
  change: { label: "Change it", means: "Costs at least 1.5 times your best ad per order or lead, or sold less than it cost." },
  loss: { label: "Losing money", means: "Each order costs you more than you keep from it. Only worth it if those people buy again." },
  stop: { label: "Stop it", means: "100 clicks or more and not one order or lead. Fix the ad or the page it opens first." },
};

const clean = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(n, 1e9) : 0; };

export function readRows(v: unknown): ResultRow[] {
  return list(v).map(obj).map((r, i) => ({
    name: str(r.name, 60) || `Ad ${i + 1}`, spend: clean(r.spend), clicks: Math.round(clean(r.clicks)),
    results: Math.round(clean(r.results)), sales: clean(r.sales),
  })).filter((r) => r.spend > 0).slice(0, 8);
}

const rates = (r: ResultRow, keep: number) => ({
  perClick: r.clicks ? r.spend / r.clicks : null,
  perResult: r.results ? r.spend / r.results : null,
  back: r.sales ? r.sales / r.spend : null,
  profit: keep ? r.results * keep - r.spend : null,
});

/** `keep` is what one order leaves the owner after the product's own cost; 0 = not given. */
export function judge(rows: ResultRow[], keep = 0): Pick<Review, "rows" | "total" | "keep"> {
  const ready = (r: ResultRow) => r.results >= 5 || r.clicks >= 100;
  const costs = rows.filter((r) => ready(r) && r.results >= 5).map((r) => r.spend / r.results);
  const best = costs.length ? Math.min(...costs) : null;
  const verdict = (r: ResultRow): Verdict => {
    if (!ready(r)) return "early";
    if (!r.results) return "stop";
    const cost = r.spend / r.results;
    if (keep && cost > keep) return "loss";
    if ((r.sales && r.sales < r.spend) || (best && cost >= best * 1.5)) return "change";
    return best === cost && rows.length > 1 ? "more" : "keep";
  };
  const sum = (k: "spend" | "clicks" | "results" | "sales") => rows.reduce((n, r) => n + r[k], 0);
  // Sales left blank for some ads would make the total look worse than it is.
  const total = { name: "Total", spend: sum("spend"), clicks: sum("clicks"), results: sum("results"), sales: rows.every((r) => r.sales) ? sum("sales") : 0 };
  return { rows: rows.map((r) => ({ ...r, ...rates(r, keep), verdict: verdict(r) })), total: { ...total, ...rates(total, keep) }, keep };
}

/** Cost per order now against the last earlier check. Only where both have at least 5 orders:
 *  below that, a change is mostly luck. */
export function compare(before: Snapshot | null, rows: ResultRow[]): Since | null {
  if (!before) return null;
  const all = (list: ResultRow[]) => ({ name: "All ads", spend: list.reduce((n, r) => n + r.spend, 0), results: list.reduce((n, r) => n + r.results, 0) });
  const changes = [all(rows), ...rows].flatMap((r) => {
    // Unnamed rows are only "Ad 1", "Ad 2", which may be a different ad each time.
    const old = r.name === "All ads" ? all(before.rows) : /^Ad \d$/.test(r.name) ? undefined : before.rows.find((x) => flat(x.name) === flat(r.name));
    if (!old || old.results < 5 || r.results < 5) return [];
    const was = old.spend / old.results, now = r.spend / r.results;
    return [{ name: r.name, was, now, change: Math.round((now / was - 1) * 100) }];
  });
  return changes.length ? { date: before.date, changes } : null;
}

export const shortDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const changeText = (c: Since["changes"][number]) =>
  `${c.name}: each order cost ${money(c.was)}, now ${money(c.now)}${Math.abs(c.change) < 5 ? " (about the same)" : ` (${Math.abs(c.change)}% ${c.change > 0 ? "costlier" : "cheaper"})`}`;

/** Money and rates the way the owner sees them: whole numbers, decimals only when small. */
export const money = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: n < 10 ? 1 : 0 });

export function resultsTable({ rows, total, keep, since }: Pick<Review, "rows" | "total" | "keep" | "since">): string {
  const line = (r: Omit<Judged, "verdict">, verdict: string) => [
    `${r.name}: spent ${money(r.spend)}`, `${r.clicks || "unknown"} clicks`, `${r.results} orders or leads`,
    r.perClick && `${money(r.perClick)} per click`, r.perResult && `${money(r.perResult)} per order or lead`,
    r.back && `sales ${money(r.sales)}, which is ${r.back.toFixed(1)} for every 1 spent`,
    r.profit != null && (r.profit < 0 ? `lost ${money(-r.profit)} after ad cost` : `${money(r.profit)} left after ad cost`), verdict,
  ].filter(Boolean).join("; ");
  return [
    keep ? `The owner keeps ${money(keep)} from each order before ad cost.` : "",
    ...rows.map((r) => line(r, `verdict: ${VERDICTS[r.verdict].label}`)), rows.length > 1 ? line(total, "") : "",
    since ? [`Compared with the check on ${shortDate(since.date)}:`, ...since.changes.map(changeText)].join("\n") : "",
  ].filter(Boolean).join("\n");
}

/** Figures of 100 or more that aren't in the material. Small numbers are advice, not results,
 *  and so are percentages unless `percents` says they are being reported as facts. */
export function madeUpFigures(text: string, table: string, percents = false): string[] {
  const known = new Set((table.match(NUMBER) ?? []).map(digits));
  return (text.match(NUMBER) ?? []).filter((n) => (/%/.test(n) ? percents : Number(digits(n)) >= 100) && !known.has(digits(n)));
}

export function parseReview(text: string, table: string): Pick<Review, "summary" | "why" | "next" | "test"> | null {
  const j = readJson(text);
  if (!j) return null;
  const honest = (s: string) => (madeUpFigures(s, table).length ? "" : s);
  const lines = (v: unknown) => unique(list(v).map((x) => honest(str(x, 320)))).slice(0, 4);
  const summary = honest(str(j.summary, 600));
  const next = lines(j.next);
  return summary && next.length ? { summary, why: lines(j.why), next, test: honest(str(j.test, 400)) } : null;
}

/* ---------- Replies that stop halfway ---------- */

// Free models sometimes stop mid-sentence and call it done.
const ENDING = /(?:[.!?।…:;)\]}"'”’*_`|>]|\p{Extended_Pictographic}\uFE0F?)\s*$/u;

/** The reply if it reads as finished; null if it was cut off. On the last try, what came
 *  before the unfinished sentence, as long as that is worth showing. */
export function finished(raw: string, lastTry: boolean): string | null {
  const text = raw.trim();
  if (!text) return null;
  const last = text.split("\n").at(-1) ?? "";
  // Headings, list items and short sign-offs often end without a full stop.
  const loose = /^\s*(#|[-*•]\s|\d+[.)]\s|\|)/.test(last) && (last.match(/\S+/g)?.length ?? 0) >= 4;
  if (ENDING.test(text) || loose) return text;
  if (!lastTry) return null;
  const upTo = Math.max(...[...text.matchAll(/[.!?।](?=\s|$)|\n/g)].map((m) => m.index + 1), 0);
  const kept = text.slice(0, upTo).trim();
  return kept.length >= 40 ? kept : null;
}

/* ---------- What the other tools get to know ---------- */

export type Turn = { role: "user" | "assistant"; content: string };

export type Lessons = { path?: Path | null; talk?: Said[]; health?: Health | null; trends?: Trends | null; voices?: Voices | null; rivals?: Rivals | null; results?: Review | null };

/** What the owner has found out so far, for the next ads, reel, plan and answers. Each part has
 *  its own limit so that one long part can't push out another. */
export function learnedText({ path, talk, health, trends, voices, rivals, results }: Lessons): string {
  const part = (max: number, ...lines: (string | false | null | undefined)[]) => lines.filter(Boolean).join("\n").slice(0, max);
  const next = path?.steps.find((s) => !s.done);
  return [
    next && part(300, `Next step on the owner's path: ${next.title}. ${next.why}`),
    health && part(500, `Health check: ${LEAKS[health.leak].label}.${health.young ? " The business is in its first year." : ""}`, `Chosen job this week: ${health.step}`),
    trends && part(700, "Trends:", ...trends.topics.map((t) => `- ${topicText(t)}`), ...trends.rising.map((r) => `- ${r.text}`), `Timing: ${trends.now}`),
    voices && part(900, "Customers' own words:", ...voices.words.slice(0, 7).map((w) => `- ${w.about}: "${w.quote.slice(0, 120)}"`), voices.moments.length > 0 && `They buy when: ${voices.moments.map((m) => m.moment).join("; ")}`),
    !!talk?.length && part(600, "What buyers say online about other sellers, not this one:", ...talk.filter((s) => !s.you).slice(0, 5).map((s) => `- ${s.about}: "${s.quote.slice(0, 110)}"`)),
    rivals?.ads.length && part(900, "Competitor ads the owner found:",
      ...rivals.gaps.map((g) => `Nobody says: ${g}`), ...rivals.ads.slice(0, 4).map((a) => `- ${a.type}${ranFor(a) && `, ${ranFor(a)}`}: ${a.hook.slice(0, 110)}`)),
    results && part(1_100, "The owner's own ad results:", resultsTable(results), results.test && `Test next: ${results.test}`),
  ].filter(Boolean).join("\n\n");
}

/** A short record of what Orbit already wrote, so answers fit it. */
export function madeText(ads: AdPack | null, plan: MarketingPlan | null): string {
  return [
    ads && ["Ads already written:", ...ads.social.map((a) => `- ${a.headline}: ${a.primary}`)].join("\n"),
    plan && ["This week's plan:", ...plan.split.map((s) => `${s.channel} ${s.percent}%`), ...plan.days.map((d) => `Day ${d.day}: ${d.task}`)].join("\n"),
  ].filter(Boolean).join("\n\n").slice(0, 2_800);
}

export const rivalsText = (r: Rivals) => [
  ...r.ads.map((a, i) => [`${i + 1}. ${a.who || "Unnamed"} (${a.type}${ranFor(a) && `, ${ranFor(a)}`})`, `Opens with: ${a.hook}`,
    a.offer && `Offer: ${a.offer}`, a.cta && `Button: ${a.cta}`, a.why, a.risk && `Don't copy: ${a.risk}`, a.link].filter(Boolean).join("\n")),
  ["What they have in common", ...r.common.map((x) => `- ${x}`)].join("\n"),
  ["What nobody says", ...r.gaps.map((x) => `- ${x}`)].join("\n"),
  ["Ideas for your ads", ...r.ideas.map((x) => `- ${x}`)].join("\n"),
].join("\n\n");

export const reviewText = (r: Review) => [
  resultsTable(r), r.summary, r.why.length && ["Likely reasons", ...r.why.map((x) => `- ${x}`)].join("\n"),
  ["Do this week", ...r.next.map((x, i) => `${i + 1}. ${x}`)].join("\n"), r.test && `Test next: ${r.test}`,
].filter(Boolean).join("\n\n");
