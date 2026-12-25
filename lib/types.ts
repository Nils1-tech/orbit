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

/** Optional "about me" the user sets so Orbit can address them and tailor replies.
 *  Their own words — preferences, never instructions. Stored locally in the browser. */
export type Profile = { name?: string; about?: string };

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
  /** On-device bookkeeping for cross-device sync; stripped before upload. */
  sync?: SyncMeta;
};

/** What this device last agreed with the server about one conversation. */
export type SyncMeta = {
  /** Server revision this copy is based on (0 = never uploaded). */
  rev: number;
  /** Message ids in that revision, so a later merge can tell "added" from "removed". */
  ids: string[];
  /** True when this copy has changes the server hasn't accepted yet. */
  dirty: boolean;
};

/** A conversation as the server returns it. */
export type RemoteConversation = Omit<Conversation, "sync"> & { rev: number };

/** Wire format for the chat API request. */
export type ChatRequest = {
  /** Effort level — Orbit auto-selects the model for it. */
  effort: EffortId;
  mode: ModeId;
  messages: { role: Role; content: string }[];
  /** When true, Orbit skips concise-mode (user asked to expand). */
  verbose?: boolean;
  /** Optional personalisation the user set (name + "about me"); tailors replies. */
  profile?: Profile;
};
