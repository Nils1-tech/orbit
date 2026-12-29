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

/* --- Live model discovery (auto-detect) ---
   Every provider here is OpenAI-compatible, so each exposes GET {baseURL}/models.
   We fetch the real list per configured provider and cache it, so the picker only
   ever shows models that actually exist right now — no more id-drift 404s. */
export type ProviderModels = { provider: Route["provider"]; label: string; models: string[] };

type Cached = { at: number; ids: string[] };
const _modelCache = new Map<Route["provider"], Cached>();
const MODEL_TTL_MS = 10 * 60 * 1000;

// Drop obvious non-chat models (embeddings, audio, safety, rerank) from a list.
function isChatModel(id: string): boolean {
  return !/embed|whisper|tts|audio|speech|moderat|rerank|guard|bge|nomic|clip|vision-encoder|parakeet|canary/i.test(
    id,
  );
}

async function fetchProviderModels(provider: Route["provider"]): Promise<string[]> {
  const key = providerKey(provider);
  if (!key) return [];
  const cached = _modelCache.get(provider);
  if (cached && Date.now() - cached.at < MODEL_TTL_MS) return cached.ids;
  try {
    const resp = await fetch(`${PROVIDERS[provider].baseURL}/models`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (!resp.ok) return cached?.ids ?? [];
    const data = (await resp.json()) as {
      data?: { id?: string }[];
      models?: { id?: string; name?: string }[];
    };
    const raw = Array.isArray(data.data)
      ? data.data.map((m) => m.id)
      : Array.isArray(data.models)
        ? data.models.map((m) => m.id || m.name)
        : [];
    const ids = raw
      .filter((x): x is string => !!x)
      // Google's OpenAI layer prefixes ids with "models/"; chat wants the bare name.
      .map((x) => x.replace(/^models\//, ""))
      .filter(isChatModel)
      .sort();
    _modelCache.set(provider, { at: Date.now(), ids });
    return ids;
  } catch {
    return cached?.ids ?? [];
  }
}

/** Live list of available models for every configured provider (non-empty only). */
export async function listAvailableModels(): Promise<ProviderModels[]> {
  const providers = (Object.keys(PROVIDERS) as Route["provider"][]).filter((p) => !!providerKey(p));
  const out = await Promise.all(
    providers.map(async (p) => ({
      provider: p,
      label: PROVIDERS[p].label,
      models: await fetchProviderModels(p),
    })),
  );
  return out.filter((x) => x.models.length > 0);
}

export type ChatMsg = { role: "system" | "user" | "assistant"; content: string };

// Room for a thorough answer (was 1200 — too short, made replies feel cut off).
const MAX_OUTPUT_TOKENS = Number(process.env.ORBIT_MAX_OUTPUT_TOKENS || 2048);
// A touch of warmth so replies read naturally rather than flat/robotic.
const TEMPERATURE = Number(process.env.ORBIT_TEMPERATURE || 0.7);

type Delta = { kind: "thinking" } | { kind: "text"; text: string };

/* Parse an OpenAI-style SSE body into deltas. "thinking" marks reasoning the user never
   sees, whether it arrives in its own field or inline as <think>…</think>; it matters
   only as proof that the model is alive. */
async function* readDeltas(resp: Response): AsyncGenerator<Delta> {
  const reader = resp.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  // Inline <think> can only open a reply, so decide once, at the start.
  let state: "start" | "thinking" | "text" = "start";
  let held = "";

  function* onText(text: string): Generator<Delta> {
    if (state === "text") {
      yield { kind: "text", text };
      return;
    }
    held += text;
    if (state === "start") {
      const lead = held.trimStart();
      if (lead.length < 7 && "<think>".startsWith(lead)) return; // can't tell yet
      if (!lead.startsWith("<think>")) {
        state = "text";
        yield { kind: "text", text: held };
        return;
      }
      state = "thinking";
    }
    const end = held.indexOf("</think>");
    if (end === -1) {
      yield { kind: "thinking" };
      return;
    }
    state = "text";
    const rest = held.slice(end + "</think>".length).trimStart();
    if (rest) yield { kind: "text", text: rest };
  }

  function* onLine(line: string): Generator<Delta> {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return;
    const data = trimmed.slice(5).trim();
    if (!data || data === "[DONE]") return;
    let json: {
      error?: unknown;
      choices?: { delta?: { content?: string; reasoning?: string; reasoning_content?: string } }[];
    };
    try {
      json = JSON.parse(data);
    } catch {
      return; // keep-alive / malformed frame
    }
    if (json.error) throw new Error("provider error mid-stream");
    const delta = json.choices?.[0]?.delta;
    if (delta?.reasoning || delta?.reasoning_content) yield { kind: "thinking" };
    if (delta?.content) yield* onText(delta.content);
  }

  while (true) {
    const { done, value } = await reader.read();
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = done ? "" : lines.pop() || "";
    for (const line of lines) yield* onLine(line);
    if (done) break;
  }
  if (state === "start" && held) yield { kind: "text", text: held };
}

/** How long to wait on one model before trying the next. */
export type Patience = {
  /** Any sign of life (first event, including hidden reasoning). */
  aliveMs: number;
  /** First visible word. */
  answerMs: number;
};

const DEFAULT_PATIENCE: Patience = { aliveMs: 6_000, answerMs: 10_000 };
// Once a reply is streaming, a silence this long means the provider has died.
const IDLE_MS = 20_000;
// Time kept back so a backup model can still answer after slow ones are given up on.
const RESERVE_MS = 12_000;

type Opened =
  | { ok: true; stream: AsyncGenerator<string> }
  | { ok: false; reason: string; message: string };

/* Open one route and wait for its first visible word. Only then is it "the" answer, so a
   model that hangs, or spends its whole budget thinking, falls through to the next one. */
async function openRoute(
  route: Route,
  messages: ChatMsg[],
  patience: Patience,
  deadline: number,
): Promise<Opened> {
  const cfg = PROVIDERS[route.provider];
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${providerKey(route.provider)}`,
  };
  if (route.provider === "openrouter") {
    headers["HTTP-Referer"] = process.env.NEXT_PUBLIC_SITE_URL || "https://orbit.app";
    headers["X-Title"] = "Orbit";
  }

  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const giveUpIn = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => abort.abort(), Math.max(0, ms));
  };
  const started = Date.now();
  const answerMs = Math.min(patience.answerMs, Math.max(5_000, deadline - started - RESERVE_MS));

  try {
    giveUpIn(Math.min(patience.aliveMs, answerMs));
    const resp = await fetch(`${cfg.baseURL}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: route.model,
        messages,
        stream: true,
        max_tokens: route.maxTokens ?? MAX_OUTPUT_TOKENS,
        temperature: TEMPERATURE,
        ...route.extra,
      }),
      signal: abort.signal,
    });
    if (!resp.ok || !resp.body) {
      const detail = await resp.text().catch(() => "");
      clearTimeout(timer);
      return {
        ok: false,
        reason: String(resp.status),
        message: `${cfg.label} error ${resp.status}: ${detail.slice(0, 200)}`,
      };
    }

    const deltas = readDeltas(resp);
    let alive = false;
    let first = "";
    while (!first.trim()) {
      const { done, value } = await deltas.next();
      if (done) {
        clearTimeout(timer);
        return { ok: false, reason: "empty", message: `${cfg.label}: empty reply` };
      }
      if (!alive) {
        alive = true;
        giveUpIn(answerMs - (Date.now() - started));
      }
      if (value.kind === "text") first += value.text;
    }

    const stream = async function* (): AsyncGenerator<string> {
      try {
        giveUpIn(IDLE_MS);
        yield first;
        while (true) {
          giveUpIn(IDLE_MS);
          const { done, value } = await deltas.next();
          if (done) return;
          if (value.kind === "text") yield value.text;
          if (Date.now() > deadline) {
            yield `\n\n[This reply hit Orbit's time limit. Say "continue" to get the rest.]`;
            return;
          }
        }
      } finally {
        clearTimeout(timer);
        abort.abort(); // stop the provider if the reader left early
      }
    };
    return { ok: true, stream: stream() };
  } catch (e) {
    clearTimeout(timer);
    const timedOut = abort.signal.aborted;
    return {
      ok: false,
      reason: timedOut ? "timeout" : "network",
      message: `${cfg.label}: ${timedOut ? "timed out" : e instanceof Error ? e.message : "request failed"}`,
    };
  }
}

/* Remember routes that just failed, so one dead model doesn't slow down every message.
   Per server instance and short-lived; a resting route is still used as a last resort. */
const _restUntil = new Map<string, number>();
const routeKey = (r: Route) => `${r.provider}|${r.model}`;
function restMs(reason: string): number {
  if (["401", "403", "404", "410"].includes(reason)) return 10 * 60_000; // gone or not allowed
  if (reason === "timeout") return 3 * 60_000;
  if (reason === "429" || reason === "network" || reason.startsWith("5")) return 60_000;
  return 0; // e.g. 400/413: this one request was the problem, not the model
}

/** One entry per model tried, e.g. "0:404 2:ok". Positions only, never model names. */
type Attempts = { attempts: string[] };
export type OpenResult =
  | ({ kind: "stream"; route: Route; stream: AsyncGenerator<string> } & Attempts)
  | ({ kind: "error"; message: string } & Attempts)
  | ({ kind: "nokey" } & Attempts);

/* Try each configured route in order; the first to produce a visible word wins, and we know
   which before any bytes reach the user. ANY failure moves on to the next route: they span
   providers, so an outage, rate limit, retired id or bad key on one must not stop the rest.
   Returns "nokey" when no route's key is set, "error" when every route fails. */
export async function openChatStream(
  routes: Route[],
  messages: ChatMsg[],
  opts: { patience?: Patience; deadline?: number } = {},
): Promise<OpenResult> {
  const attempts: string[] = [];
  const configured = routes.map((route, i) => ({ route, i })).filter((x) => routeConfigured(x.route));
  if (configured.length === 0) return { kind: "nokey", attempts };

  const resting = (r: Route) => (_restUntil.get(routeKey(r)) ?? 0) > Date.now();
  const ordered = [
    ...configured.filter((x) => !resting(x.route)),
    ...configured.filter((x) => resting(x.route)),
  ];
  const deadline = opts.deadline ?? Date.now() + 55_000;

  let lastError = "";
  for (const { route, i } of ordered) {
    if (attempts.length > 0 && Date.now() > deadline) break;
    const opened = await openRoute(route, messages, opts.patience ?? DEFAULT_PATIENCE, deadline);
    if (opened.ok) {
      _restUntil.delete(routeKey(route));
      attempts.push(`${i}:ok`);
      return { kind: "stream", route, stream: opened.stream, attempts };
    }
    attempts.push(`${i}:${opened.reason}`);
    lastError = opened.message;
    const rest = restMs(opened.reason);
    if (rest) _restUntil.set(routeKey(route), Date.now() + rest);
    console.warn(`[orbit] ${route.model} skipped (${opened.reason}): ${opened.message}`);
  }
  return { kind: "error", message: lastError || "No model could be reached.", attempts };
}

/* --- Clearly-labeled mock, used only when NO provider key is configured --- */

const MOCK_LINES = [
  "Orbit isn't connected to a live AI model yet, so this is a sample reply, not a real answer.",
  "",
  "To get real responses, an operator needs to add a model provider API key "
    + "(for example OPENROUTER_API_KEY or GROQ_API_KEY) on the server and redeploy.",
  "",
  "Everything else in Orbit is real: your message, this conversation, the modes and the thinking levels all work.",
];

export async function* streamMock(): AsyncGenerator<string> {
  for (const line of MOCK_LINES) {
    for (const word of (line + "\n").split(/(\s+)/)) {
      yield word;
      await new Promise((r) => setTimeout(r, 12));
    }
  }
}
