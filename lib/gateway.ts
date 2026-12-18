/* Server-only model gateway.
   Isolates all provider-specific behavior behind one streaming interface so
   providers can be swapped without touching the app. Secrets stay here and are
   never sent to the browser.

   Providers used here all speak the OpenAI /chat/completions format. Free tiers
   (Groq, Google Gemini, Mistral) come first so the launch costs nothing; OpenRouter
   and OpenAI are paid/BYOK fallbacks. Adding a provider = one entry here. */

import type { Route } from "./models";

type ProviderCfg = { baseURL: string; keyEnvs: string[]; label: string };

/* keyEnvs lists accepted env-var names per provider, tried in order. We accept
   common spellings (e.g. GOOGLE_API_KEY / GEMINI_API_KEY / Gemini_API_KEY) so an
   operator's natural naming in the host dashboard "just works" without a rename.
   Env names are case-sensitive, so list the casings people actually use. */
const PROVIDERS: Record<Route["provider"], ProviderCfg> = {
  // --- free tiers (no cost to run the launch) ---
  groq: {
    baseURL: "https://api.groq.com/openai/v1",
    keyEnvs: ["GROQ_API_KEY", "Groq_API_KEY"],
    label: "Groq",
  },
  google: {
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai",
    keyEnvs: ["GOOGLE_API_KEY", "GEMINI_API_KEY", "Gemini_API_KEY", "Google_API_KEY"],
    label: "Gemini",
  },
  mistral: {
    baseURL: "https://api.mistral.ai/v1",
    keyEnvs: ["MISTRAL_API_KEY", "Mistral_API_KEY"],
    label: "Mistral",
  },
  nvidia: {
    // NVIDIA NIM — OpenAI-compatible, big free catalogue (build.nvidia.com)
    baseURL: process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1",
    keyEnvs: ["NVIDIA_API_KEY", "Nvidia_API_KEY", "NVIDIA_NIM_API_KEY", "NGC_API_KEY"],
    label: "NVIDIA",
  },
  // --- paid / bring-your-own-key ---
  openrouter: {
    baseURL: "https://openrouter.ai/api/v1",
    keyEnvs: ["OPENROUTER_API_KEY", "OpenRouter_API_KEY"],
    label: "OpenRouter",
  },
  openai: {
    baseURL: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
    keyEnvs: ["OPENAI_API_KEY", "OpenAI_API_KEY"],
    label: "OpenAI",
  },
};

/* First non-empty value among a provider's accepted env names. */
function providerKey(provider: Route["provider"]): string | undefined {
  for (const name of PROVIDERS[provider].keyEnvs) {
    const v = process.env[name];
    if (v) return v;
  }
  return undefined;
}

export function routeConfigured(route: Route): boolean {
  return !!providerKey(route.provider);
}

export function anyProviderConfigured(): boolean {
  return (Object.keys(PROVIDERS) as Route["provider"][]).some((p) => !!providerKey(p));
}

export type ChatMsg = { role: "system" | "user" | "assistant"; content: string };

const MAX_OUTPUT_TOKENS = Number(process.env.ORBIT_MAX_OUTPUT_TOKENS || 1200);

/* Which HTTP failures mean "this model/route is unavailable — try the next one"
   vs "stop, the key itself is bad". Model id drift (providers rename/retire ids),
   404s and rate limits (429) should fall through to the next provider; auth errors
   (401/403) should not, because every route for that provider will fail the same way. */
function shouldFallThrough(status: number, detail: string): boolean {
  if (status === 404 || status === 429) return true;
  if (status === 400 && /model|not\s*found|does not exist|decommission|deprecat/i.test(detail))
    return true;
  return false;
}

async function openResponse(route: Route, messages: ChatMsg[]): Promise<Response> {
  const cfg = PROVIDERS[route.provider];
  const key = providerKey(route.provider);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${key}`,
  };
  if (route.provider === "openrouter") {
    headers["HTTP-Referer"] = process.env.NEXT_PUBLIC_SITE_URL || "https://orbit.app";
    headers["X-Title"] = "Orbit";
  }
  return fetch(`${cfg.baseURL}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({ model: route.model, messages, stream: true, max_tokens: MAX_OUTPUT_TOKENS }),
  });
}

async function* streamFromResponse(resp: Response): AsyncGenerator<string> {
  const reader = resp.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const json = JSON.parse(data);
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) yield delta as string;
      } catch {
        /* ignore keep-alive / partial frames */
      }
    }
  }
}

export type OpenResult =
  | { kind: "stream"; route: Route; stream: AsyncGenerator<string> }
  | { kind: "error"; message: string }
  | { kind: "nokey" };

/* Try each configured route in order. The FIRST route whose request returns OK wins,
   and we know which one before any bytes stream — so the response label is accurate.
   A stale model id (404 / "model not found") or a rate limit falls through to the next
   route; an auth error stops. Returns "nokey" when no route's provider key is set. */
export async function openChatStream(routes: Route[], messages: ChatMsg[]): Promise<OpenResult> {
  const configured = routes.filter(routeConfigured);
  if (configured.length === 0) return { kind: "nokey" };

  let lastError = "";
  for (let i = 0; i < configured.length; i++) {
    const route = configured[i];
    const label = PROVIDERS[route.provider].label;
    let resp: Response;
    try {
      resp = await openResponse(route, messages);
    } catch (e) {
      lastError = `${label}: ${e instanceof Error ? e.message : "request failed"}`;
      continue; // network error → try next route
    }
    if (resp.ok && resp.body) {
      return { kind: "stream", route, stream: streamFromResponse(resp) };
    }
    const detail = await resp.text().catch(() => "");
    lastError = `${label} error ${resp.status}: ${detail.slice(0, 200)}`;
    const isLast = i === configured.length - 1;
    if (!isLast && shouldFallThrough(resp.status, detail)) continue;
    break; // auth error or last route: stop
  }
  return { kind: "error", message: lastError || "No model could be reached." };
}

/* --- Clearly-labeled mock, used only when NO provider key is configured --- */

const MOCK_LINES = [
  "Orbit isn't connected to a live AI model yet, so this is a sample reply — not a real answer.",
  "",
  "To get real responses, an operator needs to add a model provider API key "
    + "(for example OPENROUTER_API_KEY or GROQ_API_KEY) on the server and redeploy.",
  "",
  "Everything else in Orbit is real: your message, this conversation, modes, and the model picker all work.",
];

export async function* streamMock(): AsyncGenerator<string> {
  for (const line of MOCK_LINES) {
    for (const word of (line + "\n").split(/(\s+)/)) {
      yield word;
      await new Promise((r) => setTimeout(r, 12));
    }
  }
}
