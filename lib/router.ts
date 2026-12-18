/* Smart router — the heart of "cheaper + smarter".

   Given the latest user message (and mode), it picks the cheapest free model that
   can do the job well, so people don't burn tokens sending a "thanks" to a big
   model. It is a fast heuristic — NO extra model call, so it adds zero cost and
   zero latency. Only engages when the user left the model on "Orbit Smart" (auto);
   an explicit model choice is always respected.

   Returns the chosen auto-tier card id ("fast" | "balanced" | "capable") plus a
   short human reason shown in the UI for transparency. */

import type { ModeId } from "./types";
import { FREE_MODELS, type ModelCard } from "./models";

export type RouteKind = "trivial" | "simple" | "complex";
export type RouterResult = {
  modelId: "fast" | "balanced" | "capable";
  kind: RouteKind;
  reason: string;
};

const GREETING_RE =
  /^(hi+|hey+|hello+|yo+|sup|hiya|howdy|thanks?|thank you|thx|ty|ok(ay)?|cool|nice|great|good (morning|afternoon|evening|night)|gm|gn|bye|see ya|lol|haha+|👍|🙏|❤️?)[!.\s]*$/i;

const COMPLEX_HINT_RE =
  /\b(analy[sz]e|explain why|step[-\s]?by[-\s]?step|reason|prove|derive|calculate|compute|debug|optimi[sz]e|refactor|algorithm|essay|research|compare|trade[-\s]?offs?|architecture|strateg(y|ic)|write (me )?(a|an) (essay|report|plan|program|script|function)|code|regex|sql|math|theorem)\b/i;

const CODE_RE = /```|\bfunction\b|\bclass\b|=>|;\s*$|\bdef\b|\bimport\b/;

/** A canned, instant answer for pure pleasantries — saves a model call entirely. */
export function instantReply(text: string): string | null {
  const t = text.trim();
  if (t.length <= 24 && GREETING_RE.test(t)) {
    if (/thank|thx|ty|🙏/i.test(t)) return "You're welcome! What would you like to do next?";
    if (/bye|see ya|gn|good night/i.test(t)) return "Take care! I'm here whenever you need me.";
    return "Hey! What can Orbit help you with today?";
  }
  return null;
}

export function classify(text: string, mode: ModeId): RouterResult {
  const t = text.trim();
  const len = t.length;

  if (len <= 24 && GREETING_RE.test(t)) {
    return { modelId: "fast", kind: "trivial", reason: "Quick greeting → Fast model (saves tokens)" };
  }

  const looksComplex =
    len > 600 ||
    CODE_RE.test(t) ||
    COMPLEX_HINT_RE.test(t) ||
    mode === "research" ||
    (mode === "study" && len > 120);

  if (looksComplex) {
    return {
      modelId: "capable",
      kind: "complex",
      reason:
        mode === "research"
          ? "Research task → Capable model"
          : len > 600
            ? "Long / detailed request → Capable model"
            : "Reasoning or code → Capable model",
    };
  }

  if (len <= 120) {
    return { modelId: "fast", kind: "simple", reason: "Short question → Fast model (saves tokens)" };
  }

  return { modelId: "balanced", kind: "simple", reason: "Everyday task → Balanced model" };
}

/* ---- Top-3 model suggestions ----
   Orbit recommends the best 3 models for the current query (ranked by task fit, cheapest
   capable first to save tokens). The user can tap one, or ignore it and pick any model
   from the full picker. Pure heuristic; drawn from the free catalogue. */

export type Suggestion = { model: ModelCard; reason: string; top?: boolean };

const NOTE: Record<string, string> = {
  "deepseek-r1": "Best for reasoning & code",
  "gemini-pro": "Strong, long context",
  "llama-70b": "Great all-rounder",
  "llama-8b": "Fastest — saves the most tokens",
  "gemini-flash": "Fast & capable",
  "mistral-small": "Light & quick",
  "deepseek-chat": "Solid all-rounder",
  "qwen-32b": "Good for code",
  "gemma-2": "Light & quick",
};

function byId(id: string): ModelCard | undefined {
  return FREE_MODELS.find((m) => m.id === id);
}

export function rankModels(text: string, mode: ModeId): Suggestion[] {
  const t = text.trim();
  let ids: string[];

  if (mode === "research") {
    ids = ["gemini-pro", "deepseek-r1", "llama-70b"];
  } else {
    const { kind } = classify(t, mode);
    if (kind === "complex") ids = ["deepseek-r1", "gemini-pro", "llama-70b"];
    else if (kind === "trivial" || t.length <= 120) ids = ["llama-8b", "gemini-flash", "mistral-small"];
    else ids = ["llama-70b", "gemini-pro", "deepseek-chat"];
  }

  return ids
    .map((id) => byId(id))
    .filter((m): m is ModelCard => !!m)
    .map((model, i) => ({
      model,
      reason: i === 0 ? `Top pick — ${NOTE[model.id] ?? "recommended"}` : NOTE[model.id] ?? "good option",
      top: i === 0,
    }));
}
