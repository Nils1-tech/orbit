/* Orbit — looking up a competitor's ads in Google's public Ads Transparency Center (server only).

   Google offers no API for this, so the lookup goes through SerpApi. Set SERPAPI_API_KEY to turn
   it on; without it the Competitors tab works as before, by pasting. The free plan is about 250
   lookups a month, and one competitor costs 1 for the list plus 1 for each ad whose words are
   read (READS). Swapping the provider is a change in THIS file only. */

import { publicUrl } from "./search";
import { str, obj } from "./marketing";
import { readCreatives, readDetails, sellersOf, type AdLook, type SeenAd } from "./marketingAds";

const key = () => (process.env.SERPAPI_API_KEY || process.env.SERPAPI_KEY || "").trim();
export const adsConfigured = () => !!key();

const INDIA = "2356";
const PER_SELLER = 8;
const MAX_ADS = 24;

export type Miss = "quota" | "failed";

/** One call to the provider. The key is in the address, so the address is never logged. */
async function call(params: Record<string, string>, timeoutMs: number): Promise<{ data: Record<string, unknown> } | { miss: Miss }> {
  try {
    const resp = await fetch(`https://serpapi.com/search.json?${new URLSearchParams({ ...params, api_key: key() })}`, { signal: AbortSignal.timeout(timeoutMs) });
    const data = obj(await resp.json().catch(() => null));
    const error = str(data.error, 300);
    // "Hasn't returned any results" is an answer: they show no ads there.
    if (resp.ok && Object.keys(data).length && (!error || /any results/i.test(error))) return { data };
    console.warn(`[orbit] ad lookup refused: ${resp.status}${resp.status === 401 ? " (check SERPAPI_API_KEY)" : ""}`);
    return { miss: resp.status === 429 || /run out of searches/i.test(error) ? "quota" : "failed" };
  } catch (e) {
    console.warn(`[orbit] ad lookup failed: ${e instanceof Error ? e.name : "unknown"}`);
    return { miss: "failed" };
  }
}

/** A YouTube video's public title. */
async function videoTitle(id: string): Promise<string> {
  try {
    const resp = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(4_000) });
    return resp.ok ? str(obj(await resp.json()).title, 200) : "";
  } catch {
    return "";
  }
}

async function withWords(ad: SeenAd, region: Record<string, string>): Promise<SeenAd> {
  let video = ad.video ?? "", words = "";
  if (!video) {
    const got = await call({ engine: "google_ads_transparency_center_ad_details", advertiser_id: ad.by, creative_id: ad.id, ...region }, 10_000);
    if ("data" in got) ({ words, video } = readDetails(got.data));
  }
  if (video) words = (await videoTitle(video)) || words;
  return { ...ad, words, ...(video && { video }) };
}

const _recent = new Map<string, { at: number; look: AdLook }>();
const REUSE_MS = 6 * 3_600_000;

/** What someone typed, as the website it is, or "" when it is a name. */
export const siteOf = (query: string) => {
  const url = publicUrl(query);
  return url ? new URL(url).hostname.toLowerCase().replace(/^www\./, "") : "";
};

/** A competitor's ads, with the words of the longest-shown ones. */
export async function findAds(query: string, { india, reads }: { india: boolean; reads: number }): Promise<{ look: AdLook } | { miss: Miss }> {
  const site = siteOf(query), text = site || query.trim();
  const id = `${india}|${reads}|${text.toLowerCase()}`;
  const hit = _recent.get(id);
  if (hit && Date.now() - hit.at < REUSE_MS) return { look: hit.look };

  const region: Record<string, string> = india ? { region: INDIA } : {};
  const got = await call({ engine: "google_ads_transparency_center", text, num: "100", ...region }, 20_000);
  if ("miss" in got) return got;

  const all = readCreatives(got.data, site);
  const kept = new Map<string, number>();
  let ads = all.filter((a) => {
    const n = (kept.get(a.by) ?? 0) + 1;
    kept.set(a.by, n);
    return n <= PER_SELLER;
  }).slice(0, MAX_ADS);
  // Words inside a picture can't be read, so those ads are listed but not opened.
  const open = new Set(ads.filter((a) => a.kind !== "image").slice(0, reads).map((a) => a.id));
  ads = await Promise.all(ads.map((a) => (open.has(a.id) ? withWords(a, region) : a)));
  const look: AdLook = { query: text, site: !!site, india, capped: !!obj(got.data.serpapi_pagination).next_page_token, sellers: sellersOf(all), ads };
  if (_recent.size >= 100) _recent.delete(_recent.keys().next().value!);
  _recent.set(id, { at: Date.now(), look });
  return { look };
}
