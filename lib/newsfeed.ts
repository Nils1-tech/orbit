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
};

type Source = { name: string; url: string };

export const SOURCES: Source[] = [
  { name: "TechCrunch AI", url: "https://techcrunch.com/category/artificial-intelligence/feed/" },
  { name: "VentureBeat AI", url: "https://venturebeat.com/category/ai/feed/" },
  { name: "The Verge AI", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml" },
  { name: "MIT Tech Review AI", url: "https://www.technologyreview.com/topic/artificial-intelligence/feed" },
  {
    name: "Google News · AI",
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
    .replace(/&#39;/g, "'")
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
  // first <img> in content:encoded or description
  const html = text(item["content:encoded"]) || text(item["description"]) || text(item["summary"]);
  const m = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (m) return m[1];
  return undefined;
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
      const title = stripHtml(text(it.title));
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
      const summary = stripHtml(text(it.description) || text(it.summary)).slice(0, 180);
      items.push({
        title,
        url,
        source: src.name,
        publishedAt: isNaN(publishedAt) ? Date.now() : publishedAt,
        image: findImage(it),
        summary: summary || undefined,
      });
    }
    return items;
  } catch {
    return [];
  }
}

export async function getAINews(limit = 24): Promise<{ items: FeedItem[]; ok: boolean }> {
  const results = await Promise.allSettled(SOURCES.map(fetchSource));
  const all: FeedItem[] = [];
  for (const r of results) if (r.status === "fulfilled") all.push(...r.value);

  // dedupe by normalized title
  const seen = new Set<string>();
  const deduped = all.filter((i) => {
    const key = i.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  deduped.sort((a, b) => b.publishedAt - a.publishedAt);
  return { items: deduped.slice(0, limit), ok: deduped.length > 0 };
}
