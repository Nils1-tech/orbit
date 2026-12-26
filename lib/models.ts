/* The model catalogue the user sees.

   Launch stance (owner decision): free models only — Gemini, Llama, Qwen,
   DeepSeek, Gemma, Mistral — served through genuinely-free provider tiers (Groq,
   Google AI Studio, Mistral) so it costs nothing to run. GPT / Claude / Grok are
   "Premium" and gated behind a waitlist (access: "paid"): they only work if a paid
   key is set (BYOK), and are shown to measure demand before we pay for anything.

   Layers:
   1. "Orbit Smart (Auto)" — the default. The server router reads each message and
      picks the cheapest free model that can do the job (see lib/router.ts).
   2. Auto tiers (Fast / Balanced / Capable) — manual auto-pick across free providers.
   3. Named free models grouped by family, for people who want a specific one.
   4. Premium models (waitlist) + a "paste any model id" box (OpenRouter, BYOK).

   Each model has ordered `routes`; the gateway uses the first route whose key is
   set, so free tiers are tried before any paid fallback. */

export type Provider = "groq" | "google" | "mistral" | "nvidia" | "openrouter" | "openai";
export type Route = {
  provider: Provider;
  model: string;
  /** Provider-specific request fields, e.g. how much the model should reason. */
  extra?: Record<string, unknown>;
  /** Output cap for this route. Hidden reasoning counts towards it. */
  maxTokens?: number;
};

export type ModelFamily =
  | "Auto"
  | "Google"
  | "Meta Llama"
  | "DeepSeek"
  | "Qwen"
  | "Moonshot"
  | "Mistral"
  | "NVIDIA"
  | "OpenAI"
  | "Anthropic"
  | "xAI";

export type ModelCard = {
  id: string;
  name: string;
  blurb: string;
  tier: "Fast" | "Balanced" | "More capable";
  family: ModelFamily;
  /** "free" runs on a free provider tier; "paid" needs a paid/BYOK key (waitlist). */
  access: "free" | "paid";
  routes: Route[];
};

/* ---- Layer 1 + 2: Auto choices (all free) ---- */
const AUTO: ModelCard[] = [
  {
    id: "auto",
    name: "Orbit Smart",
    blurb: "Orbit reads your message and picks the best free model — saving tokens automatically.",
    tier: "Balanced",
    family: "Auto",
    access: "free",
    routes: [
      { provider: "groq", model: "openai/gpt-oss-20b" },
      { provider: "groq", model: "llama-3.3-70b-versatile" },
      { provider: "google", model: "gemini-flash-latest" },
      { provider: "openrouter", model: "deepseek/deepseek-chat" },
    ],
  },
  {
    id: "fast",
    name: "Orbit Fast",
    blurb: "Quick replies for everyday questions and drafts.",
    tier: "Fast",
    family: "Auto",
    access: "free",
    routes: [
      { provider: "groq", model: "openai/gpt-oss-20b" },
      { provider: "groq", model: "llama-3.1-8b-instant" },
      { provider: "google", model: "gemini-flash-latest" },
      { provider: "openrouter", model: "google/gemini-flash-1.5" },
    ],
  },
  {
    id: "balanced",
    name: "Orbit Balanced",
    blurb: "A strong all-rounder for most tasks.",
    tier: "Balanced",
    family: "Auto",
    access: "free",
    routes: [
      { provider: "groq", model: "openai/gpt-oss-120b" },
      { provider: "groq", model: "llama-3.3-70b-versatile" },
      { provider: "google", model: "gemini-pro-latest" },
      { provider: "openrouter", model: "deepseek/deepseek-chat" },
    ],
  },
  {
    id: "capable",
    name: "Orbit Capable",
    blurb: "Deeper reasoning for harder research and analysis.",
    tier: "More capable",
    family: "Auto",
    access: "free",
    routes: [
      { provider: "google", model: "gemini-pro-latest" },
      { provider: "groq", model: "openai/gpt-oss-120b" },
      { provider: "openrouter", model: "deepseek/deepseek-r1" },
    ],
  },
];

/* ---- Layer 3: named FREE models (routed to free providers first) ---- */
const FREE: ModelCard[] = [
  // Google (Gemini free tier via AI Studio; Gemma open via Groq).
  // Use the "-latest" aliases so Google's version bumps don't 404 us, with a
  // concrete 2.5 id as fallback. (Gemini 1.5 / 2.0 ids are retired on the API.)
  { id: "gemini-flash", name: "Gemini Flash", blurb: "Google's fast model — free tier.", tier: "Fast", family: "Google", access: "free", routes: [{ provider: "google", model: "gemini-flash-latest" }, { provider: "google", model: "gemini-2.5-flash" }] },
  { id: "gemini-pro", name: "Gemini Pro", blurb: "Google's capable model — free tier.", tier: "More capable", family: "Google", access: "free", routes: [{ provider: "google", model: "gemini-pro-latest" }, { provider: "google", model: "gemini-2.5-pro" }, { provider: "google", model: "gemini-flash-latest" }] },
  { id: "gemma-2", name: "Gemma 2 9B", blurb: "Google's open model — fast on Groq.", tier: "Fast", family: "Google", access: "free", routes: [{ provider: "groq", model: "gemma2-9b-it" }, { provider: "openrouter", model: "google/gemma-2-9b-it" }] },

  // Meta Llama (free on Groq)
  { id: "llama-4-maverick", name: "Llama 4 Maverick", blurb: "Meta's largest open model — free on Groq.", tier: "More capable", family: "Meta Llama", access: "free", routes: [{ provider: "groq", model: "meta-llama/llama-4-maverick-17b-128e-instruct" }, { provider: "groq", model: "llama-3.3-70b-versatile" }, { provider: "groq", model: "openai/gpt-oss-120b" }] },
  { id: "llama-4-scout", name: "Llama 4 Scout", blurb: "Meta's newest open model — free on Groq.", tier: "Balanced", family: "Meta Llama", access: "free", routes: [{ provider: "groq", model: "meta-llama/llama-4-scout-17b-16e-instruct" }, { provider: "groq", model: "llama-3.3-70b-versatile" }, { provider: "groq", model: "openai/gpt-oss-20b" }] },
  { id: "llama-70b", name: "Llama 3.3 70B", blurb: "Meta's capable open model — free on Groq.", tier: "Balanced", family: "Meta Llama", access: "free", routes: [{ provider: "groq", model: "llama-3.3-70b-versatile" }, { provider: "openrouter", model: "meta-llama/llama-3.3-70b-instruct" }, { provider: "groq", model: "openai/gpt-oss-120b" }] },
  { id: "llama-8b", name: "Llama 3.1 8B", blurb: "Small, very fast Meta model — free on Groq.", tier: "Fast", family: "Meta Llama", access: "free", routes: [{ provider: "groq", model: "llama-3.1-8b-instant" }, { provider: "openrouter", model: "meta-llama/llama-3.1-8b-instruct" }, { provider: "groq", model: "openai/gpt-oss-20b" }] },

  // DeepSeek (R1 distill free on Groq)
  { id: "deepseek-r1", name: "DeepSeek R1", blurb: "Full DeepSeek R1 reasoning — free on NVIDIA NIM.", tier: "More capable", family: "DeepSeek", access: "free", routes: [{ provider: "nvidia", model: "deepseek-ai/deepseek-r1" }, { provider: "openrouter", model: "deepseek/deepseek-r1" }, { provider: "groq", model: "deepseek-r1-distill-llama-70b" }, { provider: "groq", model: "openai/gpt-oss-120b" }] },
  { id: "deepseek-chat", name: "DeepSeek V3", blurb: "Strong open all-rounder — free on NVIDIA NIM.", tier: "Balanced", family: "DeepSeek", access: "free", routes: [{ provider: "nvidia", model: "deepseek-ai/deepseek-v3" }, { provider: "openrouter", model: "deepseek/deepseek-chat" }, { provider: "groq", model: "openai/gpt-oss-120b" }] },

  // Qwen (open — free on Groq)
  { id: "qwen3-32b", name: "Qwen 3 32B", blurb: "Alibaba's newest open model — free on Groq.", tier: "Balanced", family: "Qwen", access: "free", routes: [{ provider: "groq", model: "qwen/qwen3-32b" }, { provider: "openrouter", model: "qwen/qwen-2.5-72b-instruct" }, { provider: "groq", model: "openai/gpt-oss-20b" }] },
  { id: "qwen-32b", name: "Qwen 2.5 32B", blurb: "Alibaba's capable open model.", tier: "Balanced", family: "Qwen", access: "free", routes: [{ provider: "groq", model: "qwen-2.5-32b" }, { provider: "openrouter", model: "qwen/qwen-2.5-72b-instruct" }, { provider: "groq", model: "openai/gpt-oss-20b" }] },

  // Moonshot (Kimi — free on Groq)
  { id: "kimi-k2", name: "Kimi K2", blurb: "Moonshot's capable open model — free on Groq.", tier: "More capable", family: "Moonshot", access: "free", routes: [{ provider: "groq", model: "moonshotai/kimi-k2-instruct" }, { provider: "groq", model: "openai/gpt-oss-120b" }] },

  // NVIDIA NIM (free — needs a free NVIDIA_API_KEY from build.nvidia.com).
  // These models flow through NVIDIA's OpenAI-compatible endpoint. Where the same
  // model also exists on Groq, a Groq fallback keeps it answering even before the
  // NVIDIA key is added; NVIDIA-only cards stay in sample mode until the key is set.
  { id: "llama-405b", name: "Llama 3.1 405B", blurb: "Meta's largest model — free on NVIDIA NIM.", tier: "More capable", family: "Meta Llama", access: "free", routes: [{ provider: "nvidia", model: "meta/llama-3.1-405b-instruct" }] },
  { id: "deepseek-r1-full", name: "DeepSeek R1 (full)", blurb: "Full DeepSeek R1 reasoning — free on NVIDIA NIM.", tier: "More capable", family: "DeepSeek", access: "free", routes: [{ provider: "nvidia", model: "deepseek-ai/deepseek-r1" }, { provider: "groq", model: "deepseek-r1-distill-llama-70b" }] },
  { id: "qwq-32b", name: "Qwen QwQ 32B", blurb: "Qwen's reasoning model — free on NVIDIA NIM.", tier: "More capable", family: "Qwen", access: "free", routes: [{ provider: "nvidia", model: "qwen/qwq-32b" }, { provider: "groq", model: "qwen/qwen3-32b" }] },
  { id: "mixtral-8x22b", name: "Mixtral 8x22B", blurb: "Mistral's big mixture-of-experts — free on NVIDIA NIM.", tier: "Balanced", family: "Mistral", access: "free", routes: [{ provider: "nvidia", model: "mistralai/mixtral-8x22b-instruct-v0.1" }] },
  { id: "gemma-27b", name: "Gemma 2 27B", blurb: "Google's larger open model — free on NVIDIA NIM.", tier: "Balanced", family: "Google", access: "free", routes: [{ provider: "nvidia", model: "google/gemma-2-27b-it" }, { provider: "groq", model: "gemma2-9b-it" }] },
  { id: "nemotron-70b", name: "Llama 3.1 Nemotron 70B", blurb: "NVIDIA's tuned Llama — free on NVIDIA NIM.", tier: "More capable", family: "NVIDIA", access: "free", routes: [{ provider: "nvidia", model: "nvidia/llama-3.1-nemotron-70b-instruct" }] },

  // OpenAI open models (GPT-OSS — free on Groq)
  { id: "gpt-oss-120b", name: "GPT-OSS 120B", blurb: "OpenAI's open model — free on Groq.", tier: "More capable", family: "OpenAI", access: "free", routes: [{ provider: "groq", model: "openai/gpt-oss-120b" }] },
  { id: "gpt-oss-20b", name: "GPT-OSS 20B", blurb: "OpenAI's open model — fast & free on Groq.", tier: "Fast", family: "OpenAI", access: "free", routes: [{ provider: "groq", model: "openai/gpt-oss-20b" }] },

  // Mistral (free tier)
  { id: "mistral-small", name: "Mistral Small", blurb: "Fast, efficient Mistral model — free tier.", tier: "Fast", family: "Mistral", access: "free", routes: [{ provider: "mistral", model: "mistral-small-latest" }, { provider: "openrouter", model: "mistralai/mistral-small" }, { provider: "groq", model: "openai/gpt-oss-20b" }] },
];

/* ---- Layer 4: PREMIUM models (waitlist; only work with a paid/BYOK key) ---- */
const PAID: ModelCard[] = [
  { id: "gpt-4o", name: "GPT-4o", blurb: "OpenAI's flagship. Needs a paid key.", tier: "More capable", family: "OpenAI", access: "paid", routes: [{ provider: "openrouter", model: "openai/gpt-4o" }, { provider: "openai", model: "gpt-4o" }] },
  { id: "gpt-4o-mini", name: "GPT-4o mini", blurb: "Fast, cheap OpenAI model. Needs a paid key.", tier: "Fast", family: "OpenAI", access: "paid", routes: [{ provider: "openrouter", model: "openai/gpt-4o-mini" }, { provider: "openai", model: "gpt-4o-mini" }] },
  { id: "claude-sonnet", name: "Claude 3.5 Sonnet", blurb: "Anthropic's balanced flagship. Needs a paid key.", tier: "More capable", family: "Anthropic", access: "paid", routes: [{ provider: "openrouter", model: "anthropic/claude-3.5-sonnet" }] },
  { id: "claude-haiku", name: "Claude 3.5 Haiku", blurb: "Fast Anthropic model. Needs a paid key.", tier: "Fast", family: "Anthropic", access: "paid", routes: [{ provider: "openrouter", model: "anthropic/claude-3.5-haiku" }] },
  { id: "grok-2", name: "Grok 2", blurb: "xAI's model. Needs a paid key.", tier: "Balanced", family: "xAI", access: "paid", routes: [{ provider: "openrouter", model: "x-ai/grok-2-1212" }] },
];

export const MODELS: ModelCard[] = [...AUTO, ...FREE, ...PAID];
export const FREE_MODELS: ModelCard[] = [...AUTO, ...FREE];
export const PAID_MODELS: ModelCard[] = PAID;

/** Family display order within the free section. */
export const FAMILY_ORDER: ModelFamily[] = [
  "Auto", "Google", "Meta Llama", "DeepSeek", "Qwen", "Moonshot", "Mistral", "NVIDIA", "OpenAI", "Anthropic", "xAI",
];

export const DEFAULT_MODEL_ID = "auto";
export const CUSTOM_PREFIX = "or:";
// A live auto-detected model: "live:<provider>|<model id>" (| avoids ":" clashes).
export const LIVE_PREFIX = "live:";

const FREE_PROVIDERS = new Set<Provider>(["groq", "google", "mistral", "nvidia"]);

export function makeLiveId(provider: Provider, model: string): string {
  return `${LIVE_PREFIX}${provider}|${model}`;
}

/** Build a card for a live auto-detected model id. */
export function liveCard(id: string): ModelCard {
  const rest = id.slice(LIVE_PREFIX.length);
  const bar = rest.indexOf("|");
  const provider = (bar >= 0 ? rest.slice(0, bar) : "nvidia") as Provider;
  const model = bar >= 0 ? rest.slice(bar + 1) : rest;
  const free = FREE_PROVIDERS.has(provider);
  return {
    id,
    name: model,
    blurb: `Live model via ${provider}${free ? " — free" : " — needs a paid key"}.`,
    tier: "Balanced",
    family: "Auto",
    access: free ? "free" : "paid",
    routes: [{ provider, model }],
  };
}

export function getModel(id: string): ModelCard {
  if (typeof id === "string" && id.startsWith(LIVE_PREFIX)) {
    return liveCard(id);
  }
  if (typeof id === "string" && id.startsWith(CUSTOM_PREFIX)) {
    const model = id.slice(CUSTOM_PREFIX.length).trim();
    return {
      id,
      name: model || "Custom model",
      blurb: "Custom model id sent through OpenRouter.",
      tier: "More capable",
      family: "OpenAI",
      access: "paid",
      routes: [
        { provider: "openrouter", model },
        { provider: "openai", model },
      ],
    };
  }
  return MODELS.find((m) => m.id === id) ?? MODELS.find((m) => m.id === DEFAULT_MODEL_ID)!;
}

/* ============================================================
   EFFORT TIERS — the only control the user sees.

   Owner decision: hide model names entirely. Instead of picking a model,
   the user picks how hard Orbit should think (Quick → Max), and Orbit
   auto-selects the strongest AVAILABLE model for that level. Each tier is
   an ordered route list: strongest model first, with a free Groq/Gemini
   "safety-net" route last so a level ALWAYS answers even if the top model's
   provider/key is missing or its id has drifted (the gateway falls through
   404 / rate-limit / missing-key to the next route). Users never see which
   model ran — the reply is labelled just "Orbit · <level>".
   ============================================================ */
export type EffortId = "quick" | "balanced" | "smart" | "max";

export type EffortTier = {
  id: EffortId;
  name: string;
  blurb: string;
  routes: Route[];
  /** How long to wait on one model before trying the next. Deeper levels may think longer. */
  patience: { aliveMs: number; answerMs: number };
};

/* Models checked against each provider's live list on 26 Dec 2026 (GET /api/models shows the
   current one). Providers retire ids often: when a level feels slow or weak, look at the
   X-Orbit-Attempts header on /api/chat, then update the ids here.
   Every level spans at least two providers, so one outage or rate limit never silences it. */
const GPT_OSS_120B = (effort: "low" | "medium" | "high", maxTokens?: number): Route => ({
  provider: "groq",
  model: "openai/gpt-oss-120b",
  extra: { reasoning_effort: effort },
  maxTokens,
});
const QWEN_FAST: Route = {
  provider: "groq",
  model: "qwen/qwen3.8-27b",
  extra: { reasoning_effort: "none" },
};
// The bigger Gemini Flash models never started replying on our free key (Dec 2026); Lite does.
const GEMINI_LITE: Route = { provider: "google", model: "gemini-3.5-flash-lite" };
const GPT_OSS_20B: Route = {
  provider: "groq",
  model: "openai/gpt-oss-20b",
  extra: { reasoning_effort: "low" },
};
const NEMOTRON_SUPER = (thinking: boolean): Route => ({
  provider: "nvidia",
  model: "nvidia/nemotron-3.5-super-vl-120b-a12b",
  extra: { chat_template_kwargs: { enable_thinking: thinking } },
  maxTokens: thinking ? 6144 : 3072,
});

export const EFFORT_TIERS: EffortTier[] = [
  {
    id: "quick",
    name: "Quick",
    blurb: "Fast & light — everyday questions and quick drafts. Uses the fewest tokens.",
    routes: [QWEN_FAST, GPT_OSS_20B, GEMINI_LITE],
    patience: { aliveMs: 5_000, answerMs: 8_000 },
  },
  {
    id: "balanced",
    name: "Balanced",
    blurb: "A strong all-rounder for most tasks — the best default.",
    // "medium", not "low": low got simple money maths wrong, confidently.
    routes: [GPT_OSS_120B("medium", 3072), QWEN_FAST, GPT_OSS_20B, GEMINI_LITE],
    patience: { aliveMs: 6_000, answerMs: 10_000 },
  },
  {
    id: "smart",
    name: "Smart",
    blurb: "A bigger model for harder questions, writing and analysis.",
    routes: [
      NEMOTRON_SUPER(false),
      GPT_OSS_120B("medium", 3072),
      GEMINI_LITE,
      QWEN_FAST,
    ],
    patience: { aliveMs: 8_000, answerMs: 18_000 },
  },
  {
    id: "max",
    name: "Max",
    blurb: "Deepest reasoning — coding, maths and tricky problems. Slower, costs the most.",
    routes: [
      NEMOTRON_SUPER(true),
      GPT_OSS_120B("high", 4096),
      GEMINI_LITE,
      QWEN_FAST,
    ],
    patience: { aliveMs: 10_000, answerMs: 30_000 },
  },
];

/* Code mode. Quick and Balanced lead with the best fast coder; Smart and Max already lead
   with the strongest models available, so they keep their own order. */
export function codeRoutes(tier: EffortTier): Route[] {
  if (tier.id === "smart" || tier.id === "max") return tier.routes;
  return [GPT_OSS_120B("medium", 3072), ...tier.routes];
}

/* Orbit Marketing. Compared on the same Hinglish ad and reel briefs (26 Dec 2026): Gemini Lite
   wrote the most natural copy and kept to the instructions; the rest are backups. */
export const MARKETING_ROUTES: Route[] = [
  // Hindi takes several times the tokens of English; a cut-off reply is unusable here.
  { ...GEMINI_LITE, maxTokens: 6144 },
  GPT_OSS_120B("medium", 4096),
  { ...NEMOTRON_SUPER(false), maxTokens: 6144 },
  { ...QWEN_FAST, maxTokens: 4096 },
];
export const MARKETING_PATIENCE = { aliveMs: 8_000, answerMs: 18_000 };

export const DEFAULT_EFFORT: EffortId = "balanced";

export function getEffort(id: string | undefined): EffortTier {
  return (
    EFFORT_TIERS.find((t) => t.id === id) ??
    EFFORT_TIERS.find((t) => t.id === DEFAULT_EFFORT)!
  );
}
