/* Web search for Research mode — server only.

   Main provider: TAVILY (one key, AI-ready extracts; free tier 1,000 searches/mo,
   no card): ORBIT_SEARCH_API_KEY.

   Legacy fallback: GOOGLE CUSTOM SEARCH (GOOGLE_SEARCH_API_KEY + GOOGLE_SEARCH_CX).
   Google has closed that API to new customers and ends it on 1 January 2027
   (https://developers.google.com/custom-search/v1/overview). Until then it is only
   tried when Tavily isn't set or Tavily fails; from that date Orbit stops calling
   it. The Google code can be deleted once the date has passed.

   /api/status reports `searchConnected` from searchConfigured(). When nothing is
   set, Research mode answers from the model's own knowledge (clearly stated).
   When a provider is set but the search fails, runSearch() reports `failed` so the
   chat route can tell the model and the user plainly (never fabricated sources).

   Honesty (CLAUDE.md): only REAL retrieved URLs ever become citations; the model
   is told to cite only from the numbered results and never invent one. Swapping/
   adding a provider is a change in THIS file only. */

import type { Citation } from "./types";

/** Google's Custom Search JSON API stops serving on this date. */
const GOOGLE_CSE_SHUTDOWN = Date.UTC(2027, 0, 1);

function googleConfigured(now = Date.now()): boolean {
  if (now >= GOOGLE_CSE_SHUTDOWN) return false;
  return !!(process.env.GOOGLE_SEARCH_API_KEY && process.env.GOOGLE_SEARCH_CX);
}
function tavilyConfigured(): boolean {
  return !!process.env.ORBIT_SEARCH_API_KEY;
}

export function searchConfigured(): boolean {
  return tavilyConfigured() || googleConfigured();
}

/** Which provider is tried first (for logs / status detail). */
export function searchProvider(): "tavily" | "google" | null {
  if (tavilyConfigured()) return "tavily";
  if (googleConfigured()) return "google";
  return null;
}

export type SearchResult = { title: string; url: string; snippet: string };

/** Thrown inside a provider when it didn't answer properly (so we can fall back). */
class SearchError extends Error {}

function clampN(n: number, hi: number): number {
  return Math.min(Math.max(n, 1), hi);
}

/** Google Programmable Search (Custom Search JSON API). */
async function googleSearch(query: string, maxResults: number): Promise<SearchResult[]> {
  const key = process.env.GOOGLE_SEARCH_API_KEY!;
  const cx = process.env.GOOGLE_SEARCH_CX!;
  const num = clampN(maxResults, 10);
  const url =
    `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(key)}` +
    `&cx=${encodeURIComponent(cx)}&q=${encodeURIComponent(query.slice(0, 400))}&num=${num}`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!resp.ok) throw new SearchError(`google ${resp.status}`);
  const data = (await resp.json()) as { items?: Record<string, unknown>[] };
  const items = Array.isArray(data?.items) ? data.items : [];
  return items
    .map((it) => ({
      title: String(it.title || it.link || "Source"),
      url: String(it.link || ""),
      snippet: String(it.snippet || "").slice(0, 600),
    }))
    .filter((r) => r.url.startsWith("http"))
    .slice(0, maxResults);
}

/** Tavily search (LLM-oriented extracts). */
async function tavilySearch(query: string, maxResults: number): Promise<SearchResult[]> {
  const key = process.env.ORBIT_SEARCH_API_KEY!;
  const resp = await fetch("https://api.tavily.com/search", {
    method: "POST",
    // Current Tavily API: key goes in a Bearer header (no api_key in the body).
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      query: query.slice(0, 400),
      max_results: clampN(maxResults, 8),
      search_depth: "basic",
      include_answer: false,
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!resp.ok) throw new SearchError(`tavily ${resp.status}`);
  const data = (await resp.json()) as { results?: Record<string, unknown>[] };
  const results = Array.isArray(data?.results) ? data.results : [];
  return results
    .map((r) => ({
      title: String(r.title || r.url || "Source"),
      url: String(r.url || ""),
      snippet: String(r.content || "").slice(0, 600),
    }))
    .filter((r) => r.url.startsWith("http"))
    .slice(0, maxResults);
}

export type SearchOutcome = {
  results: SearchResult[];
  /** True when a provider is set but none of them answered (error, timeout, bad key). */
  failed: boolean;
};

/** Run a web search: Tavily first, then Google (until its shutdown) as a fallback. */
export async function runSearch(query: string, maxResults = 5): Promise<SearchOutcome> {
  const q = (query || "").trim();
  if (!q) return { results: [], failed: false };
  const providers: [string, (q: string, n: number) => Promise<SearchResult[]>][] = [];
  if (tavilyConfigured()) providers.push(["tavily", tavilySearch]);
  if (googleConfigured()) providers.push(["google", googleSearch]);
  if (!providers.length) return { results: [], failed: false };

  for (const [name, search] of providers) {
    try {
      return { results: await search(q, maxResults), failed: false };
    } catch (e) {
      console.error(`[orbit] web search via ${name} failed:`, e instanceof Error ? e.message : e);
    }
  }
  return { results: [], failed: true };
}

/** Back-compat wrapper: just the results ([] on any failure). */
export async function webSearch(query: string, maxResults = 5): Promise<SearchResult[]> {
  return (await runSearch(query, maxResults)).results;
}

export function toCitations(results: SearchResult[]): Citation[] {
  return results.map((r) => ({ title: r.title, url: r.url }));
}

/** A grounding block appended to the system prompt in Research mode. */
export function groundingBlock(query: string, results: SearchResult[]): string {
  const lines = results.map((r, i) => `[${i + 1}] ${r.title}\nURL: ${r.url}\n${r.snippet}`);
  return [
    `CURRENT WEB RESULTS for the user's question (search query: "${query}").`,
    `Base your answer on these. Cite facts inline as [1], [2]… matching the numbered sources,`,
    `and cite a source only where it genuinely supports the statement. If the results don't cover`,
    `part of the question, say so plainly instead of guessing. Never cite or invent a URL that is`,
    `not in this list.`,
    ``,
    lines.join("\n\n"),
  ].join("\n");
}
