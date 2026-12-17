/* Lightweight token estimation (server + client safe).

   We don't ship a full tokenizer — a ~4-chars-per-token heuristic is accurate
   enough to drive routing decisions and the "tokens saved" meter, and costs
   nothing. It never calls a model. */

export function approxTokens(text: string): number {
  if (!text) return 0;
  // ~4 chars/token for English; round up so short strings aren't zero.
  return Math.max(1, Math.ceil(text.length / 4));
}

export function messagesTokens(messages: { content: string }[]): number {
  return messages.reduce((sum, m) => sum + approxTokens(m.content) + 4, 0); // +4 per-message overhead
}
