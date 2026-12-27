/* Orbit Marketing: the ads a competitor shows on Google and YouTube, as listed in Google's
   public Ads Transparency Center. Counting, dates and links are code. Nobody outside can see
   what an ad cost or sold, so nothing here says so. Shared by the page and the API; the
   lookup itself is in `adsearch.ts` (server only). */

import { list, obj, str } from "./marketing";

export type AdKind = "text" | "image" | "video";
/** `days` is from the first day the ad was shown to the last; null when Google gives no dates. */
export type SeenAd = {
  id: string; by: string; who: string; kind: AdKind; first: string; last: string; days: number | null;
  /** The ad's own words; for a video, only its title. Empty when it is a picture or wasn't read. */
  words: string;
  image?: string; video?: string;
};
export type Seller = { id: string; name: string; ads: number; text: number; image: number; video: number; longest: number | null };
export type AdLook = {
  /** What was looked up, and whether that is a website (exact) or a name (which can repeat). */
  query: string; site: boolean;
  india: boolean;
  /** Google had more than one page of ads, so the counts are "at least". */
  capped: boolean;
  sellers: Seller[]; ads: SeenAd[];
};

const KIND: Record<AdKind, { one: string; many: string }> = {
  text: { one: "text ad", many: "text ads" }, image: { one: "picture ad", many: "picture ads" }, video: { one: "video ad", many: "video ads" },
};
export const kindName = (k: AdKind, n = 1) => KIND[k][n === 1 ? "one" : "many"];

const YOUTUBE = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|v\/)|youtu\.be\/|ytimg\.com\/(?:vi|vi_webp)\/)([\w-]{11})(?![\w-])/;
export const youTubeId = (v: unknown) => str(v, 600).match(YOUTUBE)?.[1] ?? "";

/** Pictures are shown only from Google's own servers. */
function googleImage(v: unknown): string {
  try {
    const u = new URL(str(v, 900));
    return u.protocol === "https:" && /(^|\.)(googlesyndication\.com|googleusercontent\.com|ytimg\.com|ggpht\.com|gstatic\.com)$/.test(u.hostname) ? u.href : "";
  } catch {
    return "";
  }
}

const isoDay = (ms: number) => (Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString().slice(0, 10) : "");
const aDay = (v: unknown) => (/^20\d\d-[01]\d-[0-3]\d$/.test(str(v, 10)) ? isoDay(Date.parse(str(v, 10))) : "");
const span = (first: string, last: string) => {
  const days = first && last ? Math.round((Date.parse(last) - Date.parse(first)) / 864e5) + 1 : 0;
  return days > 0 ? days : null;
};
const ids = (by: unknown, id: unknown) => /^AR\d{5,30}$/.test(str(by, 40)) && /^CR\d{5,30}$/.test(str(id, 40));
const bare = (host: string) => host.toLowerCase().replace(/^www\./, "");

/** Google's list of ads as this app keeps it, longest-shown first. With `site`, an ad that
 *  leads to any other website is left out: a similar name must never stand in for theirs. */
export function readCreatives(data: unknown, site = ""): SeenAd[] {
  const seen = new Set<string>();
  return list(obj(data).ad_creatives).map(obj).flatMap((a): SeenAd[] => {
    const id = str(a.ad_creative_id, 40), by = str(a.advertiser_id, 40), who = str(a.advertiser, 120);
    const kind = (Object.keys(KIND) as AdKind[]).find((k) => k === str(a.format, 20).toLowerCase());
    if (!ids(by, id) || !who || !kind || seen.has(id)) return [];
    const target = bare(str(a.target_domain, 200));
    if (site && target && target !== site && !target.endsWith(`.${site}`)) return [];
    seen.add(id);
    const first = isoDay(Number(a.first_shown) * 1000), last = isoDay(Number(a.last_shown) * 1000);
    const image = googleImage(a.image), video = youTubeId(a.image) || youTubeId(a.video_link);
    return [{ id, by, who, kind, first, last, days: span(first, last), words: "", ...(image && { image }), ...(video && { video }) }];
  }).sort((a, b) => (b.days ?? 0) - (a.days ?? 0));
}

/** The words of one ad, from its own page: only what Google shows, never a guess. */
export function readDetails(data: unknown): { words: string; video: string } {
  const parts = list(obj(data).ad_creatives).map(obj);
  const lines = parts.flatMap((p) => [str(p.headline, 200) || str(p.title, 200), str(p.snippet, 500)]).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  return {
    words: [...new Set(lines)].join("\n").slice(0, 600),
    video: parts.map((p) => youTubeId(p.video_link) || youTubeId(p.raw_video_link) || youTubeId(p.image)).find(Boolean) ?? "",
  };
}

/** Who shows these ads, counted before the list is shortened. */
export function sellersOf(ads: SeenAd[]): Seller[] {
  const all = new Map<string, Seller>();
  for (const a of ads) {
    const s = all.get(a.by) ?? { id: a.by, name: a.who, ads: 0, text: 0, image: 0, video: 0, longest: null };
    s.ads++; s[a.kind]++; s.longest = a.days === null ? s.longest : Math.max(s.longest ?? 0, a.days);
    all.set(a.by, s);
  }
  return [...all.values()].sort((a, b) => b.ads - a.ads);
}

/** Ads as they come back from the browser, checked again. */
export const readSeen = (v: unknown): SeenAd[] => list(v).map(obj).flatMap((a): SeenAd[] => {
  const kind = (Object.keys(KIND) as AdKind[]).find((k) => k === a.kind);
  const id = str(a.id, 40), by = str(a.by, 40), who = str(a.who, 120), words = str(a.words, 600);
  if (!kind || !ids(by, id) || !who || !words) return [];
  const first = aDay(a.first), last = aDay(a.last);
  return [{ id, by, who, kind, first, last, days: span(first, last), words }];
}).slice(0, 12);

/** The ad's own page in the Transparency Center, where anyone can check it. */
export const adPage = (a: { by: string; id: string }, india = false) => `https://adstransparency.google.com/advertiser/${a.by}/creative/${a.id}?region=${india ? "IN" : "anywhere"}`;

export const adDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const shownFor = (a: { days: number | null; last?: string }) =>
  a.days === null || !a.last ? "" : a.days === 1 ? `shown on ${adDate(a.last)} only` : `shown over ${a.days} days, last on ${adDate(a.last)}`;

/** What one advertiser runs, in one line. */
export function sellerLine(s: Seller, look: AdLook): string {
  const kinds = (["text", "image", "video"] as const).filter((k) => s[k]).map((k) => `${s[k]} ${kindName(k, s[k])}`).join(", ");
  return `${look.capped ? "At least " : ""}${s.ads} Google ${s.ads === 1 ? "ad" : "ads"}${look.india ? " in India" : ""}: ${kinds}.${s.longest && s.longest > 1 ? ` The longest was shown over ${s.longest} days.` : ""}`;
}

/** Only the advertisers the owner said are right. */
export const chosenAds = (looks: AdLook[] = [], theirs: string[] = []) => looks.flatMap((l) => l.ads.filter((a) => theirs.includes(a.by)).map((a) => ({ ...a, india: l.india })))
  .filter((a, i, all) => all.findIndex((x) => x.id === a.id) === i);

/** Those whose words Orbit has, each wording once, longest-shown first. */
export const wordedAds = (looks?: AdLook[], theirs?: string[]) => chosenAds(looks, theirs).filter((a) => a.words)
  .sort((a, b) => (b.days ?? 0) - (a.days ?? 0)).filter((a, i, all) => all.findIndex((x) => x.words === a.words && x.by === a.by) === i);

export const looksText = (looks: AdLook[], theirs: string[]) => looks.flatMap((l) => l.sellers.filter((s) => theirs.includes(s.id)).map((s) => [
  `${s.name}${l.site ? ` (${l.query})` : ""}`, sellerLine(s, l),
  ...l.ads.filter((a) => a.by === s.id).map((a) => `- ${kindName(a.kind)}${shownFor(a) && `, ${shownFor(a)}`}${a.words ? `: ${a.words.replace(/\n/g, " / ")}` : ""}\n  ${adPage(a, l.india)}`),
].join("\n"))).join("\n\n");
