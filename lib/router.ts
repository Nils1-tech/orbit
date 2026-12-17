/* Smart router — the heart of "cheaper + smarter".

   Given the latest user message (and mode), it picks the cheapest free model that
   can do the job well, so people don't burn tokens sending a "thanks" to a big
   model. It is a fast heuristic — NO extra model call, so it adds zero cost and
   zero latency. Only engages when the user left the model on "Orbit Smart" (auto);
   an explicit model choice is always respected.

   Returns the chosen auto-tier card id ("fast" | "balanced" | "capable") plus a
   short human reason shown in the UI for transparency. */

import type { ModeId } from "./types";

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
