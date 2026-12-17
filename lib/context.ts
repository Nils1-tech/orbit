/* Smart memory — trims conversation history before sending it to the model.

   Most chat apps resend the ENTIRE conversation on every message, so cost grows
   with every turn. Orbit keeps the first user message (the anchor / topic) plus the
   most recent turns, and replaces the older middle with a short marker. This cuts
   input tokens a lot on long chats while keeping the thread coherent. Pure
   heuristic — no summarizer model call, so it's free and instant. */

import { approxTokens, messagesTokens } from "./tokens";

export type WireMsg = { role: "user" | "assistant"; content: string };

export type TrimResult = {
  messages: WireMsg[];
  originalTokens: number;
  sentTokens: number;
  savedTokens: number;
  trimmed: boolean;
};

const KEEP_RECENT = 6; // always keep the last N messages verbatim
const BUDGET_TOKENS = 3000; // target input budget for history (excl. system prompt)

export function trimHistory(messages: WireMsg[]): TrimResult {
  const originalTokens = messagesTokens(messages);

  // Short enough, or too few to trim: send as-is.
  if (messages.length <= KEEP_RECENT + 1 || originalTokens <= BUDGET_TOKENS) {
    return { messages, originalTokens, sentTokens: originalTokens, savedTokens: 0, trimmed: false };
  }

  const first = messages[0];
  const recent = messages.slice(-KEEP_RECENT);
  const droppedCount = messages.length - recent.length - 1;

  const anchor: WireMsg = {
    role: "user",
    content:
      `[Earlier in this conversation you discussed: "${first.content.slice(0, 200)}` +
      `${first.content.length > 200 ? "…" : ""}". ${droppedCount} earlier message(s) omitted to save tokens. Continue naturally.]`,
  };

  const trimmedMsgs = [anchor, ...recent];
  const sentTokens = messagesTokens(trimmedMsgs);
  return {
    messages: trimmedMsgs,
    originalTokens,
    sentTokens,
    savedTokens: Math.max(0, originalTokens - sentTokens),
    trimmed: true,
  };
}

/** A concise-mode directive appended to the system prompt unless the user asked to expand. */
export const CONCISE_DIRECTIVE =
  "\n\nAnswer concisely and directly — give the useful answer without padding, " +
  "long preambles, or restating the question. Use short paragraphs or tight bullet " +
  "points. If the user needs more, they can ask you to expand.";

/** Rough tokens a concise answer saves vs a verbose one (for the savings meter). */
export function estimateConciseSaving(promptTokens: number): number {
  // Concise replies run ~35% shorter on output; output is the pricey half.
  return Math.round(promptTokens * 0.15);
}

export { approxTokens };
