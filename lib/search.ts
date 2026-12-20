/* Web search for Research mode — server only.

   Provider: Tavily (clean, LLM-oriented results with a free tier). Gated by
   ORBIT_SEARCH_API_KEY, which /api/status already reports as `searchConnected`.
   When the key is unset, searchConfigured() is false and Research mode answers
   from the model's own knowledge (clearly stated) — no fabricated sources.

   Honesty (CLAUDE.md): only REAL retrieved URLs ever become citations. The
   model is told to cite only from the numbered results and never invent one. */

import type { Citation } from "./types";

export function searchConfigured(): boolean {
  return !!process.env.ORBIT_SEARCH_API_KEY;
}

export type SearchResult = { title: string; url: string; snippet: string };

/** Run a web search. Returns [] on any failure (caller falls back gracefully). */
export async function webSearch(query: string, maxResults = 5): Promise<SearchResult[]> {
  const key = process.env.ORBIT_SEARCH_API_KEY;
  const q = (query || "").trim();
  if (!key || !q) return [];
  try {
    const resp = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        query: q.slice(0, 400),
        max_results: Math.min(Math.max(maxResults, 1), 8),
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
