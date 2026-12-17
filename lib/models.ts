/* The model catalogue the user sees.

   Two layers:
   1. "Auto" cards (Fast / Balanced / More capable) — friendly choices backed by
      several *routes*. The gateway picks the first route whose API key is set, so
      the same choice keeps working as providers change. Great default for people
      who don't want to think about model names.
   2. Named models grouped by family (OpenAI, Anthropic, Google, DeepSeek, Llama,
      Qwen, Mistral, xAI) for people who want a specific one — plus a "paste any
      model id" escape hatch that reaches OpenRouter's full 300+ roster.

   How "every model" works: one OpenRouter key unlocks GPT, Claude, Gemini,
   DeepSeek, Qwen, Llama, Mistral and Grok through a single OpenAI-compatible API.
   Open models (Llama, Qwen, DeepSeek, Mistral, Gemma) can also run on a FREE Groq
   key — those are marked `free`. Closed models (GPT, Claude, Gemini) are cloud-only
   and always need a paid key (OpenRouter or the provider's own). */

export type Provider = "openrouter" | "groq" | "openai";
export type Route = { provider: Provider; model: string };

export type ModelFamily =
  | "Auto"
  | "OpenAI"
  | "Anthropic"
  | "Google"
  | "DeepSeek"
  | "Meta Llama"
  | "Qwen"
  | "Mistral"
  | "xAI";

export type ModelCard = {
  id: string;
  name: string;
  blurb: string;
  /** Short badge. */
  tier: "Fast" | "Balanced" | "More capable";
  family: ModelFamily;
  /** True when it can run on a free key (Groq) or a free OpenRouter route. */
  free?: boolean;
  routes: Route[];
};

/* --- Layer 1: friendly auto choices (default experience) --- */
const AUTO: ModelCard[] = [
  {
    id: "fast",
    name: "Orbit Fast",
    blurb: "Quick replies for everyday questions and drafts.",
    tier: "Fast",
    family: "Auto",
    free: true,
    routes: [
      { provider: "groq", model: "llama-3.1-8b-instant" },
      { provider: "openrouter", model: "google/gemini-flash-1.5" },
      { provider: "openai", model: "gpt-4o-mini" },
    ],
  },
  {
    id: "balanced",
    name: "Orbit Balanced",
    blurb: "A strong all-rounder for most tasks.",
    tier: "Balanced",
    family: "Auto",
    free: true,
    routes: [
      { provider: "groq", model: "llama-3.3-70b-versatile" },
      { provider: "openrouter", model: "deepseek/deepseek-chat" },
      { provider: "openai", model: "gpt-4o-mini" },
    ],
  },
  {
    id: "capable",
    name: "Orbit Capable",
    blurb: "Deeper reasoning for harder research and analysis.",
    tier: "More capable",
    family: "Auto",
    routes: [
      { provider: "openrouter", model: "anthropic/claude-3.5-sonnet" },
      { provider: "openrouter", model: "openai/gpt-4o" },
      { provider: "openai", model: "gpt-4o" },
    ],
  },
];

/* --- Layer 2: named models by family ---
   `or()` = OpenRouter route (+ OpenAI fallback for OpenAI ids). `free` entries add
   a Groq route so a free Groq key is enough. Model ids can drift over time; if one
   ever errors, use the "paste any model id" box with the current id from
   openrouter.ai/models. */
const or = (model: string, extra: Route[] = []): Route[] => [
  { provider: "openrouter", model },
  ...extra,
];

const NAMED: ModelCard[] = [
  // OpenAI (closed — paid key)
  { id: "gpt-4o", name: "GPT-4o", blurb: "OpenAI's flagship multimodal model.", tier: "More capable", family: "OpenAI", routes: or("openai/gpt-4o", [{ provider: "openai", model: "gpt-4o" }]) },
  { id: "gpt-4o-mini", name: "GPT-4o mini", blurb: "Fast, cheap OpenAI model.", tier: "Fast", family: "OpenAI", routes: or("openai/gpt-4o-mini", [{ provider: "openai", model: "gpt-4o-mini" }]) },
  { id: "gpt-4.1", name: "GPT-4.1", blurb: "Strong OpenAI model for coding and long context.", tier: "More capable", family: "OpenAI", routes: or("openai/gpt-4.1", [{ provider: "openai", model: "gpt-4.1" }]) },
  { id: "o3-mini", name: "o3-mini", blurb: "OpenAI reasoning model, efficient.", tier: "Balanced", family: "OpenAI", routes: or("openai/o3-mini") },

  // Anthropic (closed — paid key)
  { id: "claude-sonnet", name: "Claude 3.5 Sonnet", blurb: "Anthropic's balanced, highly capable model.", tier: "More capable", family: "Anthropic", routes: or("anthropic/claude-3.5-sonnet") },
  { id: "claude-haiku", name: "Claude 3.5 Haiku", blurb: "Fast, affordable Anthropic model.", tier: "Fast", family: "Anthropic", routes: or("anthropic/claude-3.5-haiku") },
  { id: "claude-opus", name: "Claude 3 Opus", blurb: "Anthropic's deepest-reasoning classic model.", tier: "More capable", family: "Anthropic", routes: or("anthropic/claude-3-opus") },

  // Google (Gemini closed — paid key; Gemma open)
  { id: "gemini-pro", name: "Gemini 1.5 Pro", blurb: "Google's capable long-context model.", tier: "More capable", family: "Google", routes: or("google/gemini-pro-1.5") },
  { id: "gemini-flash", name: "Gemini 1.5 Flash", blurb: "Fast, cheap Google model.", tier: "Fast", family: "Google", routes: or("google/gemini-flash-1.5") },
  { id: "gemma-2", name: "Gemma 2 9B", blurb: "Google's open model — can run free.", tier: "Fast", family: "Google", free: true, routes: or("google/gemma-2-9b-it", [{ provider: "groq", model: "gemma2-9b-it" }]) },

  // DeepSeek (open — free capable)
  { id: "deepseek-chat", name: "DeepSeek V3", blurb: "Strong open all-rounder, great value.", tier: "Balanced", family: "DeepSeek", routes: or("deepseek/deepseek-chat") },
  { id: "deepseek-r1", name: "DeepSeek R1", blurb: "Open reasoning model for hard problems.", tier: "More capable", family: "DeepSeek", routes: or("deepseek/deepseek-r1") },

  // Meta Llama (open — free via Groq)
  { id: "llama-70b", name: "Llama 3.3 70B", blurb: "Meta's capable open model — free on Groq.", tier: "Balanced", family: "Meta Llama", free: true, routes: or("meta-llama/llama-3.3-70b-instruct", [{ provider: "groq", model: "llama-3.3-70b-versatile" }]) },
  { id: "llama-8b", name: "Llama 3.1 8B", blurb: "Small, very fast Meta model — free on Groq.", tier: "Fast", family: "Meta Llama", free: true, routes: or("meta-llama/llama-3.1-8b-instruct", [{ provider: "groq", model: "llama-3.1-8b-instant" }]) },

  // Qwen (open)
  { id: "qwen-72b", name: "Qwen 2.5 72B", blurb: "Alibaba's strong open model.", tier: "Balanced", family: "Qwen", routes: or("qwen/qwen-2.5-72b-instruct") },
  { id: "qwen-coder", name: "Qwen 2.5 Coder 32B", blurb: "Open model tuned for code.", tier: "Balanced", family: "Qwen", routes: or("qwen/qwen-2.5-coder-32b-instruct") },

  // Mistral (open-ish)
  { id: "mistral-large", name: "Mistral Large", blurb: "Mistral's flagship model.", tier: "More capable", family: "Mistral", routes: or("mistralai/mistral-large") },
  { id: "mistral-small", name: "Mistral Small", blurb: "Fast, efficient Mistral model.", tier: "Fast", family: "Mistral", routes: or("mistralai/mistral-small") },

  // xAI (closed — paid key)
  { id: "grok-2", name: "Grok 2", blurb: "xAI's conversational model.", tier: "Balanced", family: "xAI", routes: or("x-ai/grok-2-1212") },
];

export const MODELS: ModelCard[] = [...AUTO, ...NAMED];

/** Family display order for the picker. */
export const FAMILY_ORDER: ModelFamily[] = [
  "Auto", "OpenAI", "Anthropic", "Google", "DeepSeek", "Meta Llama", "Qwen", "Mistral", "xAI",
];

export const DEFAULT_MODEL_ID = "balanced";

/** Prefix that marks a raw, user-supplied OpenRouter model id. */
export const CUSTOM_PREFIX = "or:";

export function getModel(id: string): ModelCard {
  if (typeof id === "string" && id.startsWith(CUSTOM_PREFIX)) {
    const model = id.slice(CUSTOM_PREFIX.length).trim();
    return {
      id,
      name: model || "Custom model",
      blurb: "Custom model id sent through OpenRouter.",
      tier: "More capable",
      family: "OpenAI",
      routes: [
        { provider: "openrouter", model },
        { provider: "openai", model },
      ],
    };
  }
  return MODELS.find((m) => m.id === id) ?? MODELS.find((m) => m.id === DEFAULT_MODEL_ID)!;
}
