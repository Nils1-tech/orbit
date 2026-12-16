/* The model catalogue the user sees. Deliberately small and friendly
   (architect: "avoid a large, confusing model catalogue").

   Each model is a friendly choice backed by one or more *routes* (a concrete
   provider + model id). The server gateway picks the first route whose API key
   is configured, so the same friendly choice keeps working as providers change. */

export type Route = { provider: "openrouter" | "groq" | "openai"; model: string };

export type ModelCard = {
  id: string;
  name: string;
  blurb: string;
  /** Short badge, e.g. "Fast" or "More capable". */
  tier: "Fast" | "Balanced" | "More capable";
  routes: Route[];
};

export const MODELS: ModelCard[] = [
  {
    id: "fast",
    name: "Orbit Fast",
    blurb: "Quick replies for everyday questions and drafts.",
    tier: "Fast",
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
    routes: [
      { provider: "openrouter", model: "openai/gpt-4o" },
      { provider: "openrouter", model: "anthropic/claude-3.5-sonnet" },
      { provider: "openai", model: "gpt-4o" },
    ],
  },
];

export const DEFAULT_MODEL_ID = "balanced";

export function getModel(id: string): ModelCard {
  return MODELS.find((m) => m.id === id) ?? MODELS.find((m) => m.id === DEFAULT_MODEL_ID)!;
}
