/* Web search for Research mode — server only. Multi-provider.

   Two providers, auto-selected by which keys are set (Google wins if both):

   1. GOOGLE CUSTOM SEARCH (bigger free tier: 100 queries/DAY ≈ 3,000/mo free).
      Needs BOTH: GOOGLE_SEARCH_API_KEY and GOOGLE_SEARCH_CX (a Programmable
      Search Engine id configured to "search the entire web").
      https://programmablesearchengine.google.com + Google Cloud API key.
   2. TAVILY (1,000/mo free, one key, AI-ready extracts): ORBIT_SEARCH_API_KEY.

   /api/status reports `searchConnected` from searchConfigured(). When nothing is
   set, Research mode answers from the model's own knowledge (clearly stated).

   Honesty (CLAUDE.md): only REAL retrieved URLs ever become citations; the model
   is told to cite only from the numbered results and never invent one. Any failure
   returns [] so the caller falls back gracefully. Swapping/adding a provider is a
   change in THIS file only. */

import type { Citation } from "./types";

function googleConfigured(): boolean {
  return !!(process.env.GOOGLE_SEARCH_API_KEY && process.env.GOOGLE_SEARCH_CX);
}
function tavilyConfigured(): boolean {
  return !!process.env.ORBIT_SEARCH_API_KEY;
}

export function searchConfigured(): boolean {
  return googleConfigured() || tavilyConfigured();
}

/** Which provider is active (for logs / status detail). */
export function searchProvider(): "google" | "tavily" | null {
  if (googleConfigured()) return "google";
  if (tavilyConfigured()) return "tavily";
  return null;
}

export type SearchResult = { title: string; url: string; snippet: string };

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
  if (!resp.ok) return [];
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
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: key,
      query: query.slice(0, 400),
      max_results: clampN(maxResults, 8),
      search_depth: "basic",
      include_answer: false,
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!resp.ok) return [];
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

/** Run a web search via the active provider. Returns [] on any failure. */
export async function webSearch(query: string, maxResults = 5): Promise<SearchResult[]> {
  const q = (query || "").trim();
  if (!q) return [];
  try {
    if (googleConfigured()) return await googleSearch(q, maxResults);
    if (tavilyConfigured()) return await tavilySearch(q, maxResults);
    return [];
  } catch {
    return [];
  }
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
