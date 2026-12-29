import { XMLParser } from "fast-xml-parser";

/* Live AI-news aggregator. Pulls several public RSS/Atom feeds, normalizes,
   dedupes, and sorts newest-first. Clicking an item opens the original article
   (new tab) — we never rehost article text. Runs server-side (API route). */

export type FeedItem = {
  title: string;
  url: string;
  source: string;
  publishedAt: number; // epoch ms
  image?: string;
  summary?: string;
  /** From one of the AI news desks, not the wider Google News search. */
  desk: boolean;
};

type Source = { name: string; url: string };

export const SOURCES: Source[] = [
  { name: "TechCrunch AI", url: "https://techcrunch.com/category/artificial-intelligence/feed/" },
  { name: "VentureBeat AI", url: "https://venturebeat.com/category/ai/feed/" },
  { name: "The Verge AI", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml" },
  { name: "MIT Tech Review AI", url: "https://www.technologyreview.com/topic/artificial-intelligence/feed" },
  {
    name: "Google News",
    url: "https://news.google.com/rss/search?q=artificial%20intelligence%20when:7d&hl=en-US&gl=US&ceid=US:en",
  },
];

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
});

function asArray(x: unknown): Record<string, unknown>[] {
  if (x == null) return [];
  const arr = Array.isArray(x) ? x : [x];
  return arr as Record<string, unknown>[];
}

function attr(o: Record<string, unknown>, key: string): string {
  const v = o[key];
  return typeof v === "string" ? v : "";
}

function text(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object" && v && "#text" in (v as Record<string, unknown>))
    return String((v as Record<string, unknown>)["#text"] ?? "");
  return String(v);
}

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#(?:x([0-9a-f]+)|(\d+));/gi, (all, hex, dec) => {
      const code = hex ? parseInt(hex, 16) : Number(dec);
      return code > 31 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
    })
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function findImage(item: Record<string, unknown>): string | undefined {
  // media:content / media:thumbnail
  const media = item["media:content"] || item["media:thumbnail"];
  for (const m of asArray(media)) {
    const url = attr(m, "@_url");
    if (url) return url;
  }
  // enclosure
  for (const e of asArray(item["enclosure"])) {
    const url = attr(e, "@_url");
    if (url && attr(e, "@_type").startsWith("image")) return url;
    if (url && /\.(jpg|jpeg|png|webp|gif)/i.test(url)) return url;
  }
  // first <img> in the story's text, wherever the feed puts it
  for (const key of ["content:encoded", "content", "description", "summary"]) {
    const src = text(item[key]).match(/<img[^>]+src=["'](https:[^"']+)["']/i)?.[1];
    if (src) return src.replace(/&(?:amp|#0?38);/g, "&");
  }
  return undefined;
}

/** Cut at a word, never in the middle of one. */
function shorten(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

async function fetchSource(src: Source): Promise<FeedItem[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(src.url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "OrbitNewsBot/1.0 (+https://example.com)",
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
      },
      next: { revalidate: 1800 }, // cache 30 min
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const xml = await res.text();
    const doc = parser.parse(xml);

    const channelItems = doc?.rss?.channel?.item;
    const atomEntries = doc?.feed?.entry;
    const raw = channelItems ? asArray(channelItems) : asArray(atomEntries);

    const items: FeedItem[] = [];
    for (const it of raw as Record<string, unknown>[]) {
      let title = stripHtml(text(it.title));
      // Google News lists other sites' stories: name the site, not Google.
      const site = stripHtml(text(it.source));
      if (site && title.endsWith(` - ${site}`)) title = title.slice(0, -site.length - 3).trim();
      // link: RSS string, or Atom <link href=...>
      let url = text(it.link);
      if (!url) {
        const links = asArray(it.link);
        const alt = links.find((l) => attr(l, "@_rel") === "alternate") || links[0];
        url = alt ? attr(alt, "@_href") : "";
      }
      if (!title || !url) continue;
      const dateStr = text(it.pubDate) || text(it.published) || text(it.updated);
      const publishedAt = dateStr ? Date.parse(dateStr) : Date.now();
      const about = stripHtml(text(it.description) || text(it.summary));
      const summary = about.startsWith(title.slice(0, 40)) ? "" : shorten(about, 180);
      items.push({
        title,
        url,
        source: site || src.name,
        publishedAt: isNaN(publishedAt) ? Date.now() : publishedAt,
        image: findImage(it),
        desk: src.name !== "Google News",
        summary: summary || undefined,
      });
    }
    return items;
  } catch {
    return [];
  }
}

const SHARE_TIP = /\b(stocks?|shares|etfs?|invest(ing|ors?)?|dividends?)\b/i;

export async function getAINews(limit = 24): Promise<{ items: FeedItem[]; ok: boolean }> {
  const results = await Promise.allSettled(SOURCES.map(fetchSource));
  // Google News is far busier than the AI news desks, so it fills at most a third of the list,
  // and its many share tips are left out.
  const all: FeedItem[] = [];
  results.forEach((r, i) => {
    if (r.status !== "fulfilled") return;
    const newest = r.value.sort((a, b) => b.publishedAt - a.publishedAt);
    all.push(...(SOURCES[i].name === "Google News" ? newest.filter((n) => !SHARE_TIP.test(n.title)).slice(0, Math.floor(limit / 3)) : newest));
  });

  // dedupe by normalized title
  const seen = new Set<string>();
  const deduped = all.filter((i) => {
    const key = i.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  deduped.sort((a, b) => b.publishedAt - a.publishedAt);
  const items = deduped.slice(0, limit);
  // The first story is shown large, so it comes from a news desk, with a picture if any has one.
  const lead = [items.findIndex((i) => i.desk && i.image), items.findIndex((i) => i.desk)].find((i) => i >= 0) ?? 0;
  if (lead > 0) items.unshift(...items.splice(lead, 1));
  return { items, ok: deduped.length > 0 };
}
