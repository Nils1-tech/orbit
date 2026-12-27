/* Orbit Marketing: types, parsing and checks shared by the page and the API.
   The checks here are plain code on purpose. Models miscount characters and slip in offers
   nobody approved, so limits, budget sums and "is this claim yours?" are never left to them. */

export type LanguageId = "hinglish" | "english" | "hindi";
export const LANGUAGES: { id: LanguageId; label: string }[] = [
  { id: "hinglish", label: "Hinglish" },
  { id: "english", label: "English" },
  { id: "hindi", label: "हिन्दी" },
];

export const GOALS = ["Get more orders", "Bring people to the shop", "Get calls and leads", "Launch something new", "Bring old customers back"];
export const REEL_STYLES = ["Voiceover over product shots", "Owner talking to camera", "Product demo", "Customer situation, acted out"];
export const REEL_LENGTHS = [15, 30, 45, 60];

export type Business = {
  name: string;
  website: string;
  sells: string;
  customers: string;
  place: string;
  goal: string;
  offer: string;
  /** Monthly ad budget in the owner's own currency; 0 = not given. */
  budget: number;
  language: LanguageId;
};

export const EMPTY_BUSINESS: Business = {
  name: "", website: "", sells: "", customers: "", place: "", goal: GOALS[0], offer: "", budget: 0, language: "hinglish",
};

export type Step = "lookup" | "path" | "brand" | "research" | "health" | "trends" | "voices" | "findads" | "rivals" | "ads" | "script" | "plan" | "results" | "ask";

export type SocialAd = { angle: string; primary: string; headline: string; description: string; cta: string; image: string };
export type AdPack = { social: SocialAd[]; google: { headlines: string[]; descriptions: string[] }; whatsapp: string };
export type Scene = { seconds: number; show: string; say: string; text: string };
export type ReelScript = { hooks: string[]; scenes: Scene[]; caption: string; hashtags: string[] };
export type PlanSplit = { channel: string; percent: number; why: string };
/** `offer` is a suggestion for the owner to decide on. It never goes into the ads by itself. */
export type PlanFocus = { customer: string; message: string; offer: string };
export type MarketingPlan = {
  split: PlanSplit[]; days: { day: number; task: string; post: string }[]; measure: string[];
  focus?: PlanFocus | null; weeks?: { goal: string; work: string }[];
};

/** Google rejects responsive search ads over these lengths, or with fewer than the minimums. */
export const GOOGLE_LIMITS = { headline: 30, description: 90, minHeadlines: 3, minDescriptions: 2 };

export const chars = (s: string) => [...s].length;

/* ---------- Reading what a model sent back ---------- */

export const str = (v: unknown, max = 1200) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "").trim().slice(0, max);
export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
export const unique = (a: string[]) => [...new Set(a.filter(Boolean))];

/** The JSON object in a reply, even with code fences, chatter or trailing commas around it. */
export function readJson(text: string): Record<string, unknown> | null {
  const from = text.indexOf("{");
  const to = text.lastIndexOf("}");
  if (from < 0 || to <= from) return null;
  const raw = text.slice(from, to + 1);
  for (const candidate of [raw, raw.replace(/,\s*([}\]])/g, "$1")]) {
    try {
      return obj(JSON.parse(candidate));
    } catch {
      /* try the repaired version */
    }
  }
  return null;
}

const BRIEF_LINES = [
  ["category", "Category"], ["sells", "What we sell"], ["buyers", "Who buys"], ["where", "Where"],
  ["why", "Why people choose us"], ["tone", "Tone of voice"], ["prices", "Prices and offers"],
  ["proof", "Proof we can use"], ["missing", "Missing"],
] as const;

/** The brief as labelled lines the owner can edit. Their own words are added whenever the
 *  model dropped a figure they gave us. */
export function parseBrief(text: string, b: Business): string | null {
  const j = readJson(text);
  if (!j || !str(j.category) || !str(j.sells)) return null;
  const lines = BRIEF_LINES.map(([key, label]) => {
    const v = Array.isArray(j[key]) ? (j[key] as unknown[]).map((x) => str(x)).filter(Boolean).join(", ") : str(j[key], 500);
    return `${label}: ${v.replace(/[[\]]/g, "").replace(/\s+/g, " ").trim() || "Not known yet"}`;
  });
  const own = [b.sells, b.offer].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  const kept = new Set((lines.join("\n").match(NUMBER) ?? []).map(digits));
  const dropped = (own.match(NUMBER) ?? []).some((n) => !kept.has(digits(n)));
  return [...lines, ...(dropped ? [`In your own words: ${own}`] : [])].join("\n");
}

export function parseAds(text: string): AdPack | null {
  const j = readJson(text);
  if (!j) return null;
  const social = list(j.social).map(obj).map((a) => ({
    angle: str(a.angle, 120), primary: str(a.primary), headline: str(a.headline, 120),
    description: str(a.description, 160), cta: str(a.cta, 40), image: str(a.image, 600),
  })).filter((a, i, all) => a.primary && a.headline && all.findIndex((x) => x.headline === a.headline) === i).slice(0, 3);
  const g = obj(j.google);
  const within = (v: unknown, max: number) => unique(list(v).map((x) => str(x, 300))).filter((s) => chars(s) <= max);
  const google = {
    headlines: within(g.headlines, GOOGLE_LIMITS.headline).slice(0, 15),
    descriptions: within(g.descriptions, GOOGLE_LIMITS.description).slice(0, 4),
  };
  return social.length ? { social, google, whatsapp: str(j.whatsapp) } : null;
}

export const googleReady = (p: AdPack) =>
  p.google.headlines.length >= GOOGLE_LIMITS.minHeadlines && p.google.descriptions.length >= GOOGLE_LIMITS.minDescriptions;

export function parseScript(text: string): ReelScript | null {
  const j = readJson(text);
  if (!j) return null;
  const scenes = list(j.scenes).map(obj).map((s) => ({
    seconds: Math.min(60, Math.max(1, Math.round(Number(s.seconds) || 0))),
    show: str(s.show, 400), say: str(s.say, 600), text: str(s.text, 160),
  })).filter((s) => s.show || s.say).slice(0, 12);
  const hashtags = unique(list(j.hashtags).map((h) => str(h, 60).replace(/^#*/, "#").replace(/\s+/g, ""))).filter((h) => h.length > 1).slice(0, 12);
  return scenes.length >= 2 ? { hooks: unique(list(j.hooks).map((h) => str(h, 240))).slice(0, 4), scenes, caption: str(j.caption), hashtags } : null;
}

export function parsePlan(text: string): MarketingPlan | null {
  const j = readJson(text);
  if (!j) return null;
  const raw = list(j.split).map(obj).map((s) => ({ channel: str(s.channel, 80), percent: Number(s.percent) || 0, why: str(s.why, 300) }))
    .filter((s) => s.channel && s.percent > 0).slice(0, 5);
  const days = list(j.days).map(obj).map((d, i) => ({ day: i + 1, task: str(d.task, 400), post: str(d.post, 600) })).filter((d) => d.task).slice(0, 7);
  const f = obj(j.focus);
  const focus = str(f.customer) && str(f.message) ? { customer: str(f.customer, 300), message: str(f.message, 300), offer: str(f.offer, 300) } : null;
  const weeks = list(j.weeks).map(obj).map((w) => ({ goal: str(w.goal, 200), work: str(w.work, 400) })).filter((w) => w.goal && w.work).slice(0, 3);
  return days.length >= 5 ? { split: toHundred(raw), days, measure: unique(list(j.measure).map((m) => str(m, 240))).slice(0, 5), focus, weeks } : null;
}

/** Whole percentages that add up to exactly 100. */
function toHundred(split: PlanSplit[]): PlanSplit[] {
  const total = split.reduce((n, s) => n + s.percent, 0);
  if (!total) return [];
  const out = split.map((s) => ({ ...s, percent: Math.round((s.percent / total) * 100) }));
  out[0].percent += 100 - out.reduce((n, s) => n + s.percent, 0);
  return out;
}

/** What each channel gets. The first takes the rounding, so the amounts add up to the budget. */
export function splitAmounts(split: PlanSplit[], budget: number): number[] {
  const amounts = split.map((s) => Math.round((budget * s.percent) / 100));
  if (amounts.length) amounts[0] += Math.round(budget) - amounts.reduce((n, a) => n + a, 0);
  return amounts;
}

/** Does the script fill the time it was asked for: scenes add up, and enough is said but not too much? */
export function scriptFits(s: ReelScript, seconds: number): boolean {
  const total = s.scenes.reduce((n, x) => n + x.seconds, 0);
  const voice = spokenSeconds(s.scenes.map((x) => x.say).join(" "));
  return Math.abs(total - seconds) <= 2 && voice >= seconds * 0.55 && voice <= seconds * 1.15 && s.hooks.length >= 2;
}

/** Roughly how long a voiceover takes, at an easy 2.4 words a second. */
export const spokenSeconds = (text: string) => Math.round((text.trim().match(/\S+/g)?.length ?? 0) / 2.4);

/* ---------- Claims the owner never gave us ---------- */

const PROMISES =
  /(?<![\p{L}\p{M}])(free|muft|discount|chhoot|sale|cashback|refund|returns?|cash on delivery|cod|(?:home |free |same[- ]day )?delivery|online|hygien(?:e|ic)|organic|natural|pure|shuddh|handmade|sugar[- ]free|preservatives?|guaranteed?|warranty|certified|award[- ]winning|no\.? ?1|number one|lowest price|sabse sast[aei]|limited (?:time|stock|offer|seats?|edition)|seemit|last chance|doctor[- ]recommended|clinically|डिलीवरी|ऑनलाइन|शुद्ध|मुफ़्त|मुफ्त|फ्री|छूट|डिस्काउंट|गारंटी|वारंटी|सीमित|सबसे सस्त[ाेी])(?![\p{L}\p{M}])/giu;
export const NUMBER = /(?:₹|rs\.? ?|\$)?\d(?:[\d,]*\d)?(?:\.\d+)?\s?(?:%|\+|k\b|lakh|star|off)?/giu;
export const digits = (s: string) => s.replace(/[^\d.]/g, "").replace(/\.0*$/, "");

/** Figures and promises in the copy that appear nowhere in what the owner told us, so they
 *  can check them before paying to advertise them. Blanks like [price] are not claims. */
export function unprovenClaims(copy: string, facts: string): string[] {
  const text = copy.replace(/\[[^\]\n]*\]/g, " ");
  const known = facts.toLowerCase();
  const knownNumbers = new Set((facts.match(NUMBER) ?? []).map(digits));
  const numbers = (text.match(NUMBER) ?? []).map((n) => n.trim()).filter((n) => {
    // A lone small number ("3 colours") is wording; with a unit it is a claim.
    if (/^\d$/.test(n)) return false;
    return !knownNumbers.has(digits(n));
  });
  const promises = (text.match(PROMISES) ?? []).filter((p) => !known.includes(p.toLowerCase()));
  return unique([...numbers, ...promises.map((p) => p.toLowerCase())]).slice(0, 8);
}

export const flat = (s: string) => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

/** The claims that really appear in this copy, word for word. The second AI pass that finds
 *  them can misquote, and a warning about words that aren't there helps nobody. */
export function claimsIn(claims: string[], copy: string): string[] {
  const text = flat(copy.replace(/\[[^\]\n]*\]/g, " "));
  const real = unique(claims.map((c) => c.trim().replace(/^["'“”]+|["'“”.।]+$/g, ""))).filter((c) => chars(c) >= 4 && text.includes(flat(c)));
  // "best sweets" adds nothing next to "Best sweets in Kothrud".
  return real.filter((c, i) => !real.some((o, k) => k !== i && flat(o).includes(flat(c)) && (flat(o) !== flat(c) || k < i)));
}

export function parseClaims(text: string): string[] | null {
  const j = readJson(text);
  return j && Array.isArray(j.claims) ? j.claims.map((c) => str(c, 200)).filter(Boolean).slice(0, 12) : null;
}

/** Every line a customer would see or hear, for the claim check. Camera directions are left out:
 *  the check took ordinary shots for claims, so the page looks only for figures and promises there. */
export const adsCopy = (a: AdPack) =>
  [...a.social.flatMap((x) => [x.primary, x.headline, x.description]), ...a.google.headlines, ...a.google.descriptions, a.whatsapp].join("\n");
export const scriptCopy = (s: ReelScript) => [...s.hooks, ...s.scenes.flatMap((x) => [x.say, x.text]), s.caption].join("\n");
export const planCopy = (p: MarketingPlan) => [p.focus?.message, ...p.days.map((d) => d.post)].filter(Boolean).join("\n");

/** The brief without its "Missing" line, which lists what we don't know: it proves nothing,
 *  and models paste it into the ads. */
export const knownFacts = (brief: string) =>
  brief.split("\n").filter((l) => !/^\s*missing\s*:/i.test(l) && !/:\s*not known yet\.?\s*$/i.test(l)).join("\n");

/** Everything the owner told us or approved: the only allowed source of claims. */
export const factsOf = (b: Business, brief: string) => [b.name, b.sells, b.customers, b.place, b.offer, knownFacts(brief)].join("\n");

/* ---------- Plain text, for copying and the downloadable kit ---------- */

export const socialText = (a: SocialAd) => [a.primary, "", a.headline, a.description, a.cta && `Button: ${a.cta}`].filter((x, i) => i === 1 || x).join("\n");
export const googleText = (g: AdPack["google"]) => ["Headlines", ...g.headlines, "", "Descriptions", ...g.descriptions].join("\n");
export function scriptText(s: ReelScript): string {
  let at = 0;
  const scenes = s.scenes.map((x) => {
    const from = at;
    at += x.seconds;
    return [`${from}-${at}s`, `Show: ${x.show}`, x.say && `Say: ${x.say}`, x.text && `On screen: ${x.text}`].filter(Boolean).join("\n");
  });
  return ["Opening lines to try", ...s.hooks.map((h, i) => `${i + 1}. ${h}`), "", ...scenes.flatMap((x) => [x, ""]), "Caption", s.caption, s.hashtags.join(" ")].join("\n");
}
export function planText(p: MarketingPlan, budget: number): string {
  const amounts = splitAmounts(p.split, budget);
  return [
    ...(p.focus ? ["Who to win first", p.focus.customer, "", "The one message", p.focus.message, ...(p.focus.offer ? ["", "An offer to consider (your decision)", p.focus.offer] : []), ""] : []),
    "Budget split", ...p.split.map((s, i) => `${s.channel}: ${s.percent}%${budget ? ` (${amounts[i].toLocaleString("en-IN")})` : ""}. ${s.why}`),
    "", ...p.days.flatMap((d) => [`Day ${d.day}: ${d.task}`, ...(d.post ? [`Post: ${d.post}`] : []), ""]),
    ...(p.weeks ?? []).flatMap((w, i) => [`Week ${i + 2}: ${w.goal}`, w.work, ""]),
    "What to check", ...p.measure.map((m) => `- ${m}`),
  ].join("\n");
}
