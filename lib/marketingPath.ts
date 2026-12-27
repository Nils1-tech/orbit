/* Orbit Marketing, "Your path": everything Orbit found out becomes a numbered list of findings,
   and every step and idea has to point at the ones it rests on. The list, the links and the
   check that a finding exists are code; the model only decides what to do about them.
   Shared by the page and the API. */

import { flat, list, obj, readJson, str, type Business } from "./marketing";
import { madeUpFigures, ranFor, resultsTable, type Review, type Rivals } from "./marketingHead";
import { adPage, kindName, sellerLine, shownFor, wordedAds, type AdLook } from "./marketingAds";
import { ABOUT, LEAKS, quoter, topicLines, type Health, type Trends, type Voices } from "./marketingLearn";
import type { Citation } from "./types";

/* ---------- What buyers say online ---------- */

/** Something a buyer wrote in public about sellers like this one, word for word. */
export type Said = {
  quote: string; about: (typeof ABOUT)[number]; url: string; title: string;
  /** The page carries this business's name. Names repeat, so it only MAY be about them. */
  you?: boolean;
};

export function parseTalk(text: string, results: { title: string; url: string; snippet: string }[], name = ""): Said[] | null {
  const j = readJson(text);
  if (!j || !Array.isArray(j.said)) return null;
  return list(j.said).map(obj).flatMap((s): Said[] => {
    const from = results[Number(s.source) - 1];
    const whole = from ? quoter(from.snippet)(s.quote, 260) : "";
    if (whole.split(/\s+/).length < 4) return [];
    const quote = whole.length > 250 ? `${whole.replace(/\s+\S*$/, "")}…` : whole;
    const you = !!name && names({ title: from.title, url: from.url, snippet: "" }, name);
    return [{ quote, ...(you && { you }), about: ABOUT.find((t) => flat(t) === flat(str(s.about))) ?? "Wants", url: from.url, title: from.title }];
  }).filter((s, i, all) => all.findIndex((x) => flat(x.quote) === flat(s.quote)) === i).slice(0, 8);
}

/* ---------- Is this page really about them? ---------- */

const squash = (s: string) => s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
/** Whether a page names this business. A similar name is a different business. */
export const names = (page: { title: string; url: string; snippet: string }, name: string) =>
  squash(name).length >= 3 && [page.title, page.snippet, page.url].some((t) => squash(t).includes(squash(name)));

/** Fields the owner left empty, filled from the brief Orbit wrote off their own pages. */
export function filledIn(brief: string, b: Business): Partial<Business> {
  const line = (label: string) => {
    const v = brief.match(new RegExp(`^${label}:\\s*(.+)$`, "m"))?.[1].trim() ?? "";
    return /^not known yet/i.test(v) ? "" : v;
  };
  const sells = [line("What we sell"), line("Prices and offers")].filter(Boolean).join(" ");
  // "Online" is not a place to look for competitors in.
  const where = /online|website|www\.|\.(com|in|co|net|org|shop|store)\b|ऑनलाइन/i.test(line("Where")) ? "" : line("Where");
  return {
    ...(!b.sells.trim() && sells && { sells: sells.slice(0, 800) }),
    ...(!b.customers.trim() && line("Who buys") && { customers: line("Who buys").slice(0, 300) }),
    ...(!b.place.trim() && where && { place: where.slice(0, 120) }),
  };
}

/** What the owner typed, without what Orbit filled in: the site may be a different one now. */
export const typedOnly = (b: Business, filled: (keyof Business)[]): Business => ({ ...b, ...Object.fromEntries(filled.map((k) => [k, ""])) });

/** Where they sell, judged from their own web address and prices, or null when neither says. */
export const sellsInIndia = (website: string, text: string) => /\.in(\/|$)/i.test(website.trim()) || /₹|\b(Rs\.?|INR)\s?\d|\d\s?(rupees|rupaye|lakh)\b|\bIndian?\b/i.test(text);

/* ---------- Findings ---------- */

export const KINDS = {
  results: "Your ad results", customers: "Your customers", check: "Your health check", rivals: "Competitor ads",
  market: "Your market", buyers: "Buyers online", trend: "Interest over the year", change: "Changing now",
} as const;
export type Kind = keyof typeof KINDS;
export type Finding = { kind: Kind; text: string; url?: string; title?: string };

/** The market study without the owner's own business in the table of competitors. */
export const withoutSelf = (markdown: string, name: string) => markdown.split("\n").filter((l) => {
  const first = squash(l.match(/^\s*\|([^|]*)\|/)?.[1] ?? "");
  return !(first && squash(name).length >= 3 && first.includes(squash(name)));
}).join("\n");

/** The lines of the market study that cite a source, each with the first one it cites. Only the
 *  first two parts: the gap and the ad angles after them are Orbit's own advice, not evidence. */
export function citedLines(markdown: string, sources: Citation[]): Finding[] {
  const REF = /\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\]/g;
  const facts = markdown.split(/^(?=\s*###? )/m).filter((part) => part.trim()).slice(0, 2).join("");
  return facts.split("\n").flatMap((line): Finding[] => {
    const from = [...line.matchAll(REF)].flatMap((m) => m[1].split(",")).map((n) => sources[Number(n) - 1]).find(Boolean);
    if (!from || /^\s*#/.test(line)) return [];
    const text = line.replace(REF, "").replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").replace(/\*\*|__|`/g, "")
      .split("|").map((c) => c.trim()).filter((c) => /[\p{L}\p{N}]/u.test(c)).join(" · ").replace(/\s+([.,।])/g, "$1").replace(/\s+/g, " ").trim();
    return text.length >= 15 ? [{ kind: "market", text: text.slice(0, 260), url: from.url, title: from.title }] : [];
  });
}

export type Known = {
  research?: string; sources?: Citation[]; talk?: Said[]; health?: Health | null; trends?: Trends | null;
  voices?: Voices | null; rivals?: Rivals | null; results?: Review | null; looks?: AdLook[]; theirs?: string[];
};

/** Competitors' Google and YouTube ads: how many each shows, then the words of the longest-shown. */
function adFindings(looks: AdLook[] = [], theirs: string[] = []): Finding[] {
  const lines = looks.flatMap((l) => l.sellers.filter((s) => theirs.includes(s.id)).slice(0, 2).map((s): Finding => ({
    kind: "rivals", text: `${s.name}${l.site ? ` (${l.query})` : ""}: ${sellerLine(s, l)}`,
    url: `https://adstransparency.google.com/advertiser/${s.id}?region=${l.india ? "IN" : "anywhere"}`, title: `${s.name}'s ads on Google`,
  }))).slice(0, 3);
  const words = wordedAds(looks, theirs).slice(0, 5).map((a): Finding => ({
    kind: "rivals", text: `${a.who}, ${kindName(a.kind)}${shownFor(a) && ` ${shownFor(a)}`}${a.kind === "video" ? ", titled" : ""}: "${a.words.replace(/\n/g, " ").slice(0, 150)}"`,
    url: adPage(a, a.india), title: `${a.who}'s ad on Google`,
  }));
  return [...lines, ...words];
}

/** Strongest first: what happened in their own business, then their market, then general interest. */
export function findingsOf(w: Known): Finding[] {
  const own = (kind: Kind, lines: string[], max: number): Finding[] => lines.filter(Boolean).slice(0, max).map((text) => ({ kind, text: text.slice(0, 260) }));
  // Read back the way the API does, so a path can tell whether anything has changed since.
  return readFindings([
    ...(w.results ? own("results", resultsTable(w.results).split("\n"), 6) : []),
    ...(w.voices ? own("customers", [...w.voices.moments.map((m) => `Bought for: ${m.moment} ("${m.quote}")`), ...w.voices.words.map((x) => `${x.about}: "${x.quote}"`)], 8) : []),
    ...(w.health ? own("check", [`${LEAKS[w.health.leak].label}. ${LEAKS[w.health.leak].means}`], 1) : []),
    ...(w.rivals ? own("rivals", w.rivals.ads.filter((a) => !a.link).map((a) => `${a.who || "A competitor"}${ranFor(a) && `, ${ranFor(a)}`}: "${a.hook}"`), 4) : []),
    ...adFindings(w.looks, w.theirs),
    ...citedLines(w.research ?? "", w.sources ?? []).slice(0, 7),
    ...(w.talk ?? []).slice(0, 6).map((s): Finding => ({ kind: "buyers", text: `${s.you ? "On a page with your name, so check if it is you" : "About another seller"}. ${s.about}: "${s.quote}"`, url: s.url, title: s.title })),
    ...(w.trends?.topics ?? []).map((t): Finding => ({ kind: "trend", text: `${t.title}: ${topicLines(t)}`, url: t.url, title: `${t.title} on Wikipedia` })),
    ...(w.trends?.rising ?? []).map((r): Finding => ({ kind: "change", text: r.text, url: w.trends!.sources[r.source - 1]?.url, title: w.trends!.sources[r.source - 1]?.title })),
  ]);
}

/** Findings as they come back from the browser. */
export const readFindings = (v: unknown): Finding[] => list(v).map(obj).flatMap((f): Finding[] => {
  const kind = Object.keys(KINDS).find((k) => k === f.kind) as Kind | undefined;
  const text = str(f.text, 260).replace(/\s+/g, " ");
  const url = str(f.url, 600);
  return kind && text ? [{ kind, text, ...(/^https?:\/\//.test(url) && { url, title: str(f.title, 200) || url }) }] : [];
}).slice(0, 44);

export const findingsText = (all: Finding[]) => all.map((f, i) => `[${i + 1}] ${KINDS[f.kind]}: ${f.text}`).join("\n");

/* ---------- The path ---------- */

export const WHEN = ["This week", "This month", "Next three months"] as const;
export const TOOLS = ["ads", "script", "plan", "voices", "health", "results"] as const;
export type PathTool = (typeof TOOLS)[number];
export type PathStep = { title: string; how: string; why: string; proof: number[]; when: number; watch: string; tool: PathTool | ""; done?: boolean };
export type Idea = { text: string; proof: number[] };
/** Carries its own findings, so the numbers still match after Orbit learns more. */
export type Path = { opening: string; proof: number[]; steps: PathStep[]; ideas: Idea[]; findings: Finding[] };

export function parsePath(text: string, findings: Finding[], material: string): Path | null {
  const j = readJson(text);
  if (!j) return null;
  const proof = (v: unknown) => [...new Set(list(v).map(Number))].filter((n) => Number.isInteger(n) && n >= 1 && n <= findings.length).slice(0, 3);
  const honest = (v: unknown, max: number) => {
    const s = str(v, max).replace(/\s*[[(](?:findings? )?\d{1,2}(?:\s*,\s*\d{1,2})*[\])]/gi, "").trim();
    return madeUpFigures(s, material, true).length ? "" : s;
  };
  const steps = list(j.steps).map(obj).map((s): PathStep => ({
    title: honest(s.title, 120), how: honest(s.how, 600), why: honest(s.why, 400), proof: proof(s.proof), watch: honest(s.watch, 240),
    when: Math.max(0, WHEN.findIndex((w) => flat(w) === flat(str(s.when)))), tool: TOOLS.find((t) => t === s.tool) ?? "",
  })).filter((s) => s.title && s.how && s.why && s.proof.length).sort((a, b) => a.when - b.when).slice(0, 5);
  const ideas = list(j.ideas).map(obj).map((x) => ({ text: honest(x.idea, 400), proof: proof(x.proof) }))
    .filter((x, i, all) => x.text && x.proof.length && all.findIndex((y) => y.text === x.text) === i).slice(0, 8);
  const opening = honest(j.opening, 500), base = proof(j.opening_proof);
  return opening && base.length && steps.length >= 2 ? { opening, proof: base, steps, ideas, findings } : null;
}

/* ---------- A second look ---------- */

/** The sentences that say what the findings show, with the findings each one leans on. */
export const claimsOf = (p: Path) => [{ text: p.opening, proof: p.proof }, ...p.steps.map((s) => ({ text: s.why, proof: s.proof }))];

/** Sentences that said more than their findings are replaced by the corrected ones. */
export function corrected(p: Path, reply: string, material: string): Path | null {
  const j = readJson(reply);
  if (!j || !Array.isArray(j.fix)) return null;
  const fixes = new Map(list(j.fix).map(obj).map((f) => [Number(f.id), str(f.text, 500)] as const).filter(([, t]) => t.length > 15 && !madeUpFigures(t, material, true).length));
  return { ...p, opening: fixes.get(1) ?? p.opening, steps: p.steps.map((s, i) => ({ ...s, why: fixes.get(i + 2) ?? s.why })) };
}

export const nextStep = (p: Path) => p.steps.find((s) => !s.done);

export function pathText(p: Path): string {
  const why = (n: number[]) => n.map((x) => `[${x}]`).join(" ");
  return [
    `${p.opening} ${why(p.proof)}`,
    ...p.steps.map((s, i) => [`${i + 1}. ${s.title} (${WHEN[s.when]}${s.done ? ", done" : ""})`, s.how, `Why: ${s.why} ${why(s.proof)}`, s.watch && `Watch: ${s.watch}`].filter(Boolean).join("\n")),
    p.ideas.length ? ["More ideas", ...p.ideas.map((x) => `- ${x.text} ${why(x.proof)}`)].join("\n") : "",
    ["What this is based on", ...p.findings.map((f, i) => `[${i + 1}] ${KINDS[f.kind]}: ${f.text}${f.url ? ` ${f.url}` : ""}`)].join("\n"),
  ].filter(Boolean).join("\n\n");
}

export const talkText = (talk: Said[]) => talk.map((s) => `- ${s.about}${s.you ? ", on a page with your name" : ""}: "${s.quote}" (${s.url})`).join("\n");
