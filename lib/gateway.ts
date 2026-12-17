/* Server-only model gateway.
   Isolates all provider-specific behavior behind one streaming interface so
   providers can be swapped without touching the app. Secrets stay here and are
   never sent to the browser.

   Providers used here all speak the OpenAI /chat/completions format. Free tiers
   (Groq, Google Gemini, Mistral) come first so the launch costs nothing; OpenRouter
   and OpenAI are paid/BYOK fallbacks. Adding a provider = one entry here. */

import type { Route } from "./models";

type ProviderCfg = { baseURL: string; keyEnv: string; label: string };

const PROVIDERS: Record<Route["provider"], ProviderCfg> = {
  // --- free tiers (no cost to run the launch) ---
  groq: {
    baseURL: "https://api.groq.com/openai/v1",
    keyEnv: "GROQ_API_KEY",
    label: "Groq",
  },
  google: {
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai",
    keyEnv: "GOOGLE_API_KEY",
    label: "Gemini",
  },
  mistral: {
    baseURL: "https://api.mistral.ai/v1",
    keyEnv: "MISTRAL_API_KEY",
    label: "Mistral",
  },
  // --- paid / bring-your-own-key ---
  openrouter: {
    baseURL: "https://openrouter.ai/api/v1",
    keyEnv: "OPENROUTER_API_KEY",
    label: "OpenRouter",
  },
  openai: {
    baseURL: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
    keyEnv: "OPENAI_API_KEY",
    label: "OpenAI",
  },
};

export function routeConfigured(route: Route): boolean {
  return !!process.env[PROVIDERS[route.provider].keyEnv];
}

/** The first route whose provider key is configured, or null if none are. */
export function resolveRoute(routes: Route[]): Route | null {
  return routes.find(routeConfigured) ?? null;
}

export function anyProviderConfigured(): boolean {
  return (Object.keys(PROVIDERS) as Route["provider"][]).some(
    (p) => !!process.env[PROVIDERS[p].keyEnv],
  );
}

export type ChatMsg = { role: "system" | "user" | "assistant"; content: string };

const MAX_OUTPUT_TOKENS = Number(process.env.ORBIT_MAX_OUTPUT_TOKENS || 1200);

/** Stream assistant text deltas for a resolved route. Throws on provider error. */
export async function* streamChat(
  route: Route,
  messages: ChatMsg[],
): AsyncGenerator<string> {
  const cfg = PROVIDERS[route.provider];
  const key = process.env[cfg.keyEnv];
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${key}`,
  };
  if (route.provider === "openrouter") {
    headers["HTTP-Referer"] = process.env.NEXT_PUBLIC_SITE_URL || "https://orbit.app";
    headers["X-Title"] = "Orbit";
  }

  const resp = await fetch(`${cfg.baseURL}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: route.model,
      messages,
      stream: true,
      max_tokens: MAX_OUTPUT_TOKENS,
    }),
  });

  if (!resp.ok || !resp.body) {
    const detail = await resp.text().catch(() => "");
    throw new Error(`${cfg.label} error ${resp.status}: ${detail.slice(0, 300)}`);
  }

  const reader = resp.body.getReader();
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
