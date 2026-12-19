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

/* Length is governed by the persona ("match your length to the question"), NOT by a
   terse directive — that was making answers feel robotic and cut-off. We only add a
   nudge when the user explicitly taps "Expand". */

/** Appended ONLY when the user asked to go deeper (the Expand button). */
export const STYLE_VERBOSE =
  "\n\nThe person asked you to expand on your previous answer — go deeper with more " +
  "detail, step-by-step reasoning, and concrete examples. Take the space you need.";

export { approxTokens };
