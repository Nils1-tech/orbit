/* Monthly reader counts from Wikimedia's official, free, key-free API. SERVER ONLY. It is the
   one open source of real interest data: Google's own Trends API is still invitation-only. */

import { SITE_URL } from "./site";
import { readTopic, type MonthViews, type Topic } from "./marketingLearn";

const HEADERS = { "User-Agent": `Orbit/1.0 (${SITE_URL})`, Accept: "application/json" };
const VIEWS = "https://wikimedia.org/api/rest_v1/metrics/pageviews";

// The numbers change once a month, so a day's reuse keeps us light on a free service.
const _kept = new Map<string, { at: number; value: unknown }>();
async function getJson(url: string): Promise<unknown> {
  const hit = _kept.get(url);
  if (hit && Date.now() - hit.at < 864e5) return hit.value;
  const resp = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(6_000), cache: "no-store" });
  if (!resp.ok) throw new Error(`${resp.status}`);
  const value: unknown = await resp.json();
  if (_kept.size >= 300) _kept.delete(_kept.keys().next().value!);
  _kept.set(url, { at: Date.now(), value });
  return value;
}

async function monthly(path: string, range: string): Promise<MonthViews[]> {
  const data = (await getJson(`${VIEWS}/${path}/monthly/${range}`)) as { items?: { timestamp?: string; views?: number }[] };
  return (data.items ?? []).map((i) => ({ at: `${i.timestamp?.slice(0, 4)}-${i.timestamp?.slice(4, 6)}`, views: Number(i.views) || 0 }));
}

/** Up to three of these topics that exist and have enough readers: those with a busy season
 *  first, because a flat line gives the owner nothing to act on. */
export async function topicTrends(titles: string[], now = new Date()): Promise<Topic[]> {
  try {
    const query = new URLSearchParams({ action: "query", format: "json", formatversion: "2", redirects: "1", prop: "pageprops", ppprop: "disambiguation", titles: titles.join("|") });
    const found = (await getJson(`https://en.wikipedia.org/w/api.php?${query}`)) as {
      query?: { normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[]; pages?: { title: string; ns: number; missing?: boolean; pageprops?: object }[] };
    };
    const real = new Set((found.query?.pages ?? []).filter((p) => p.ns === 0 && !p.missing && !p.pageprops).map((p) => p.title));
    const follow = (t: string) => {
      const step = (list: { from: string; to: string }[] | undefined, x: string) => list?.find((r) => r.from === x)?.to ?? x;
      return step(found.query?.redirects, step(found.query?.normalized, t));
    };
    const articles = [...new Set(titles.map(follow))].filter((t) => real.has(t));
    if (!articles.length) return [];

    // The last 36 full months: this month isn't over, so it would look like a fall.
    const day = (d: Date) => `${d.toISOString().slice(0, 10).replace(/-/g, "")}00`;
    const range = `${day(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 36, 1)))}/${day(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)))}`;
    const [all, ...each] = await Promise.all([
      monthly("aggregate/en.wikipedia/all-access/user", range),
      ...articles.map((t) => monthly(`per-article/en.wikipedia/all-access/user/${encodeURIComponent(t.replace(/ /g, "_"))}`, range).catch(() => [])),
    ]);
    const totals = new Map(all.map((m) => [m.at, m.views]));
    const read = articles
      .map((t, i) => readTopic(t, `https://en.wikipedia.org/wiki/${encodeURIComponent(t.replace(/ /g, "_"))}`, each[i], totals))
      .filter((t): t is Topic => !!t);
    return [...read.filter((t) => t.peaks.length), ...read.filter((t) => !t.peaks.length)].slice(0, 3);
  } catch (e) {
    console.warn(`[orbit] reader counts failed: ${e instanceof Error ? e.message : "unknown"}`);
    return [];
  }
}
