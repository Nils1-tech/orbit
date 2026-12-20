import type { EffortId } from "./models";

export type Role = "user" | "assistant";

export type Citation = { title: string; url: string };

export type Message = {
  id: string;
  role: Role;
  content: string;
  /** Present on research answers; sources actually retrieved for this message. */
  citations?: Citation[];
  /** Which model produced this (for transparency). */
  modelLabel?: string;
  /** Why the router picked that model (shown as a small badge). */
  routerReason?: string;
  /** Estimated tokens Orbit saved on this message (smart memory + concise). */
  savedTokens?: number;
  /** True when the content is a clearly-labeled placeholder, not a live model answer. */
  mock?: boolean;
  error?: string;
  createdAt: number;
};

export type ModeId = "everyday" | "research" | "study" | "code";

export type Conversation = {
  id: string;
  title: string;
  mode: ModeId;
  /** How hard Orbit should think. Orbit picks the model within this level. */
  effort: EffortId;
  /** Legacy field from older saved conversations (model picker era); ignored. */
  modelId?: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
};

/** Wire format for the chat API request. */
export type ChatRequest = {
  /** Effort level — Orbit auto-selects the model for it. */
  effort: EffortId;
  mode: ModeId;
  messages: { role: Role; content: string }[];
  /** When true, Orbit skips concise-mode (user asked to expand). */
  verbose?: boolean;
};
