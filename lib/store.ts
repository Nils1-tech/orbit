"use client";

import type { Conversation } from "./types";

/* On-device conversation persistence (localStorage).
   Orbit only keeps chats on the device when the user is SIGNED IN — the chat page
   gates every call here on that. Signed-in users also sync to Neon (lib/db.ts +
   lib/sync.ts) when a DATABASE_URL is set. Logged-out = ephemeral: nothing is kept. */

const KEY = "orbit.conversations.v1";
const MAX = 100;

export function loadConversations(): Conversation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as Conversation[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveConversations(list: Conversation[]) {
  if (typeof window === "undefined") return;
  try {
    const trimmed = [...list]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    /* quota or privacy mode — fail quietly */
  }
}

/** Wipe stored conversations from this device (used when the user is logged out,
    so logged-out sessions leave nothing behind). */
export function clearConversations() {
  if (typeof window === "undefined") return;
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  clearMarketing();
}

/* Orbit Marketing's current project. Same rule as chats: only for signed-in people. */
const MARKETING_KEY = "orbit.marketing.v1";
export function loadMarketing<T>(): T | null {
  try { return JSON.parse(localStorage.getItem(MARKETING_KEY) ?? "null") as T | null; } catch { return null; }
}
export function saveMarketing(work: unknown) {
  try { localStorage.setItem(MARKETING_KEY, JSON.stringify(work)); } catch { /* storage full or blocked */ }
}
export function clearMarketing() {
  try { localStorage.removeItem(MARKETING_KEY); } catch { /* ignore */ }
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function titleFrom(text: string): string {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > 42 ? t.slice(0, 42) + "…" : t || "New conversation";
}
