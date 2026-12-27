/* Orbit Marketing, finding out before making: the health check, customers' own words and
   trends. Shared by the page and the API. The weak point and every trend figure are worked
   out here in code; the model only explains them. */

import { flat, list, obj, readJson, str, unique } from "./marketing";
import { madeUpFigures } from "./marketingHead";
import type { Citation } from "./types";

const lines = (v: unknown, max = 4) => unique(list(v).map((x) => str(x, 320))).slice(0, max);

/** Accepts a quote only if it is in the text, word for word, so nobody is quoted falsely. */
export function quoter(source: string): (v: unknown, max: number) => string {
  const all = flat(source);
  return (v, max) => {
    const s = str(v, max).replace(/^["'“”]+|["'“”]+$/g, "").replace(/(\.\.\.|…)$/, "").trim();
    return s && all.includes(flat(s)) ? s : "";
  };
}

/* ---------- Health check ---------- */

export const CHECK = [
  { id: "age", ask: "How long has the business been running?", options: ["Not started yet", "Less than a year", "1 to 3 years", "More than 3 years"] },
  { id: "asks", ask: "In a normal week, how many new people ask, call or visit?", options: ["Almost nobody", "A few", "Many", "I don't know"] },
  { id: "buys", ask: "Out of 10 who ask, how many buy?", options: ["0 or 1", "2 to 4", "5 or more", "I don't know"] },
  { id: "returns", ask: "Out of 10 buyers, how many buy again or send someone?", options: ["0 or 1", "2 to 4", "5 or more", "I don't know"] },
  { id: "reviews", ask: "How many public reviews do you have, on Google or anywhere?", options: ["None", "1 to 4", "5 to 20", "More than 20"] },
] as const;
export type Answers = Partial<Record<(typeof CHECK)[number]["id"], number>>;
export type Leak = "known" | "buy" | "back" | "count" | "grow";
export type Health = { leak: Leak; young: boolean; why: string; step: string; message: string; sign: string; wait: string };

export const LEAKS: Record<Leak, { label: string; means: string }> = {
  known: { label: "Too few people know you", means: "Not enough new people reach you. Until that changes, fixing anything else won't show." },
  buy: { label: "People ask but don't buy", means: "More ads would only bring more people who don't buy. First fix what stops them: trust, price or an unclear offer." },
  back: { label: "People buy once and don't return", means: "You pay to win every customer from scratch. Bring back the ones you already have first." },
  count: { label: "You can't see where you lose people", means: "Without counting, every decision is a guess. Count for one week, then do this check again." },
  grow: { label: "No big leak", means: "The basics work. Bring in more of the right people, and watch what each order costs." },
};

export const answered = (a: Answers) => CHECK.every((q) => a[q.id] !== undefined && a[q.id]! < q.options.length);

/** The weakest link, in the order worth fixing: filling a leaking bucket wastes the ad money. */
export function findLeak(a: Answers): Leak {
  if (a.age === 0 || a.asks === 0) return "known";
  if (a.buys === 0) return "buy";
  if (a.returns === 0) return "back";
  if ([a.asks, a.buys, a.returns].includes(3)) return "count";
  return a.asks === 1 ? "known" : "grow";
}

export const answersText = (a: Answers) => CHECK.map((q) => `${q.ask} ${q.options[a[q.id] ?? 0]}`).join("\n");

export function parseHealth(text: string, a: Answers): Health | null {
  const j = readJson(text);
  const why = str(j?.why, 500), step = str(j?.step, 700);
  if (!why || !step) return null;
  return { leak: findLeak(a), young: (a.age ?? 9) <= 1, why, step, message: str(j?.message, 900), sign: str(j?.sign, 400), wait: str(j?.wait, 400) };
}

/* ---------- Customers' own words ---------- */

export const ABOUT = ["Wants", "Worry", "Loves", "Compares with"] as const;
export type Voices = { words: { quote: string; about: string }[]; moments: { moment: string; quote: string }[]; ideas: string[] };

// How WhatsApp stamps copied messages: date then time, or time then date, with or without brackets.
const DAY = "\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?", CLOCK = "\\d{1,2}[:.]\\d{2}(?:[:.]\\d{2})?\\s*(?:[ap]\\.?m\\.?)?";
const STAMP = new RegExp(`^\\u200e?\\[?(?:${DAY},?\\s+${CLOCK}|${CLOCK},\\s*${DAY})\\]?\\s*(?:-\\s*)?(?:([^:\\n]{1,40}):\\s)?`, "gim");

/** Takes out phone numbers, email addresses and the names in a chat export; people become
 *  "Person 1", "Person 2" so it is still clear who is answering whom. Runs in the browser
 *  before anything is sent, and again on the server. */
export function hidePrivate(s: string): string {
  const people: string[] = [];
  return s
    .replace(STAMP, (_all, name?: string) => {
      if (!name) return "";
      if (!people.includes(name)) people.push(name);
      return `Person ${people.indexOf(name) + 1}: `;
    })
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]")
    .replace(/(?:\+\d{1,3}[ -]?)?\b0?\d{5}[ -]?\d{5}\b|\+\d[\d -]{8,14}\d/g, "[number]");
}

export function parseVoices(text: string, pasted: string): Voices | null {
  const j = readJson(text);
  if (!j || !Array.isArray(j.words)) return null;
  const quoted = quoter(pasted);
  const words = list(j.words).map(obj)
    .map((w) => ({ quote: quoted(w.quote, 220), about: ABOUT.find((t) => flat(t) === flat(str(w.about))) ?? "Wants" }))
    .filter((w, i, all) => w.quote && all.findIndex((x) => x.quote === w.quote) === i).slice(0, 12);
  const moments = list(j.moments).map(obj).map((m) => ({ moment: str(m.moment, 160), quote: quoted(m.quote, 220) })).filter((m) => m.moment && m.quote).slice(0, 6);
  return { words, moments, ideas: lines(j.ideas) };
}

/* ---------- Trends ---------- */

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** How often one Wikipedia article was read each month, `at` being "2026-11". */
export type MonthViews = { at: string; views: number };
export type Topic = {
  title: string; url: string;
  /** January to December, 1 = an average month. */
  index: number[];
  /** Months clearly above average, 0 = January. */
  peaks: number[];
  /** Growth of the last three full months over the same three a year before, in percent;
   *  0 unless it is clear growth. */
  change: number;
  /** Readers in an average month of the last year. */
  views: number;
};
export type Trends = {
  topics: Topic[]; search: string; rising: { text: string; source: number }[];
  season: string; now: string; later: string; sources: Citation[];
};

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const middle = (a: number[]) => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

/** Seasons and direction from two or three years of monthly readers. Measured as a share of
 *  all of Wikipedia's readers, so a change in Wikipedia's own traffic isn't taken for a trend;
 *  the middle value across years keeps one viral month from looking like a season. */
export function readTopic(title: string, url: string, months: MonthViews[], all: Map<string, number>): Topic | null {
  const rows = months.filter((m) => all.get(m.at)).sort((a, b) => a.at.localeCompare(b.at)).slice(-36);
  if (rows.length < 24) return null;
  const views = Math.round(mean(rows.slice(-12).map((m) => m.views)));
  if (views < 300) return null; // too few readers to mean anything
  const share = rows.map((m) => m.views / all.get(m.at)!);
  const seen: number[][] = Array.from({ length: 12 }, () => []);
  for (let end = rows.length; end >= 12; end -= 12) {
    const usual = mean(share.slice(end - 12, end));
    for (let i = end - 12; i < end; i++) seen[Number(rows[i].at.slice(5)) - 1].push(share[i] / usual);
  }
  if (seen.some((s) => !s.length)) return null;
  const index = seen.map((s) => Math.round(middle(s) * 100) / 100);
  const peaks = index.map((v, i) => ({ v, i })).filter((x) => x.v >= 1.2).sort((a, b) => b.v - a.v).slice(0, 3).map((x) => x.i).sort((a, b) => a - b);
  // Falls are left out on purpose: articles on everyday topics are losing readers across the
  // board, so a fall says something about Wikipedia, not about demand.
  const grew = Math.round((mean(share.slice(-3)) / mean(share.slice(-15, -12)) - 1) * 100);
  // Festivals move between months and news makes spikes; neither is growth.
  const jumpy = Math.max(...share.slice(-15)) / mean(share.slice(-12)) > 2.5;
  const change = grew >= 10 && !jumpy ? grew : 0;
  return { title, url, index, peaks, change, views };
}

const and = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : a[0] ?? "");
export const seasonLine = (t: Topic) => (t.peaks.length
  ? `Interest is highest in ${and(t.peaks.map((i) => `${MONTHS[i]} (${Math.round((t.index[i] - 1) * 100)}% above usual)`))}.`
  : "Interest stays about the same all year.");
export const changeLine = (t: Topic) => (t.change >= 10 ? `It is growing: the last 3 months are ${t.change}% higher than a year ago.` : "");
/** What the next two months are usually like. */
export function comingLine(t: Topic, now = new Date()): string {
  const [a, b] = [1, 2].map((n) => (now.getMonth() + n) % 12);
  const p = Math.round(((t.index[a] + t.index[b]) / 2 - 1) * 100);
  return `${MONTHS[a]} and ${MONTHS[b]} are usually ${Math.abs(p) < 5 ? "about average" : `${Math.abs(p)}% ${p > 0 ? "above" : "below"} usual`}.`;
}
export const topicLines = (t: Topic, now = new Date()) => [seasonLine(t), t.peaks.length > 0 && comingLine(t, now), changeLine(t)].filter(Boolean).join(" ");
export const topicText = (t: Topic, now = new Date()) => `${t.title}: ${topicLines(t, now)}`;

export function parseTopics(text: string): { topics: string[]; search: string } | null {
  const j = readJson(text);
  const topics = lines(j?.topics, 6).map((t) => t.replace(/[|#<>[\]{}_]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80)).filter(Boolean);
  return topics.length ? { topics, search: str(j?.search, 60) } : null;
}

/** `material` is everything the figures may come from; `results` are the texts of the web results,
 *  and each change must be backed by words that are really in the one it names. */
export function parseTrends(text: string, material: string, results: string[]): Pick<Trends, "rising" | "season" | "now" | "later"> | null {
  const j = readJson(text);
  if (!j) return null;
  const honest = (v: unknown, max: number) => { const s = str(v, max); return madeUpFigures(s, material, true).length ? "" : s; };
  const rising = list(j.rising).map(obj).map((r) => ({ text: honest(r.text, 320).replace(/\s*\[\d+\]/g, ""), source: Number(r.source), proof: quoter(results[Number(r.source) - 1] ?? "")(r.quote, 300) }))
    .filter((r) => r.text && r.proof.split(/\s+/).length >= 4).slice(0, 3).map(({ text, source }) => ({ text, source }));
  const now = honest(j.now, 600);
  return now ? { rising, season: honest(j.season, 500), now, later: honest(j.later, 500) } : null;
}

/* ---------- As text, for the kit and for the other tools ---------- */

export const healthText = (h: Health) => [
  LEAKS[h.leak].label, h.why, `Do this week: ${h.step}`, h.message && `Words to use:\n${h.message}`, h.sign && `Count: ${h.sign}`, h.wait && `Leave for later: ${h.wait}`,
].filter(Boolean).join("\n\n");

export const voicesText = (v: Voices) => [
  ...ABOUT.map((a) => { const w = v.words.filter((x) => x.about === a); return w.length ? [a, ...w.map((x) => `- "${x.quote}"`)].join("\n") : ""; }),
  v.moments.length ? ["When they buy", ...v.moments.map((m) => `- ${m.moment} ("${m.quote}")`)].join("\n") : "",
  ["Ideas for your ads", ...v.ideas.map((x) => `- ${x}`)].join("\n"),
].filter(Boolean).join("\n\n");

export const trendsText = (t: Trends) => [
  t.topics.length ? ["Interest, from Wikipedia's reader counts", ...t.topics.map((x) => `- ${topicText(x)}`)].join("\n") : "",
  t.season,
  t.rising.length ? ["Changing now", ...t.rising.map((r) => `- ${r.text} (${t.sources[r.source - 1]?.url ?? ""})`)].join("\n") : "",
  `Next four weeks: ${t.now}`, t.later && `Prepare: ${t.later}`,
].filter(Boolean).join("\n\n");
