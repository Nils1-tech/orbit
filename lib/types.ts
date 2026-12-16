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
  /** True when the content is a clearly-labeled placeholder, not a live model answer. */
  mock?: boolean;
  error?: string;
  createdAt: number;
};

export type ModeId = "everyday" | "research" | "study";

export type Conversation = {
  id: string;
  title: string;
  mode: ModeId;
  modelId: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
};

/** Wire format for the chat API request. */
export type ChatRequest = {
  modelId: string;
  mode: ModeId;
  messages: { role: Role; content: string }[];
};
