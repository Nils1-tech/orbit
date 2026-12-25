"use client";

import type { Conversation } from "./types";

/* On-device conversation persistence (localStorage).
   Orbit only keeps chats on the device when the user is SIGNED IN — the chat page
   gates every call here on that. Signed-in users also sync to Neon (lib/db.ts +
   lib/sync.ts) when a DATABASE_URL is set. Logged-out = ephemeral: nothing is kept.

   Writes name the chats that changed and leave the rest alone, so a second tab
   with an older list can't wipe out what the first one saved. The store belongs to
   one account (OWNER_KEY), so accounts sharing a browser never mix. */

export const CONVERSATIONS_KEY = "orbit.conversations.v1";
export const OWNER_KEY = "orbit.conversations.owner.v1";
/** Ids deleted here that the server hasn't confirmed yet. */
export const DELETED_KEY = "orbit.conversations.deleted.v1";

function readList<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function trySet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false; // quota or privacy mode
  }
}

function ownedBy(owner: string): boolean {
  try { return localStorage.getItem(OWNER_KEY) === owner; } catch { return false; }
}

/** Claim this device's store for a confirmed signed-in user. Chats left by a
    different account are removed; chats from before owners were recorded are kept. */
export function openStore(owner: string) {
  try {
    const prev = localStorage.getItem(OWNER_KEY);
    if (prev && prev !== owner) clearConversations();
  } catch { /* ignore */ }
  trySet(OWNER_KEY, owner);
}

export function loadConversations(): Conversation[] {
  return readList<Conversation>(CONVERSATIONS_KEY).filter((c) => c && typeof c.id === "string");
}

/** Add or replace `changed` and drop `removed`. Returns false if it couldn't be
    saved (storage full or blocked, or the store now belongs to someone else). */
export function writeConversations(owner: string, changed: Conversation[], removed: string[] = []): boolean {
  if (typeof window === "undefined" || !ownedBy(owner)) return false;
  const byId = new Map(loadConversations().map((c) => [c.id, c]));
  for (const c of changed) byId.set(c.id, c);
  for (const id of removed) byId.delete(id);
  let list = [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  while (!trySet(CONVERSATIONS_KEY, JSON.stringify(list))) {
    // Full: make room using only chats the server already holds, oldest first.
    // A chat that exists nowhere else is never dropped.
    const safe = list.filter((c) => c.sync && !c.sync.dirty);
    if (safe.length === 0) return false;
    const drop = new Set(safe.slice(Math.floor(safe.length / 2)).map((c) => c.id));
    list = list.filter((c) => !drop.has(c.id));
  }
  return true;
}

export function loadPendingDeletes(): string[] {
  return readList<string>(DELETED_KEY).filter((id) => typeof id === "string");
}

export function addPendingDelete(owner: string, id: string) {
  if (ownedBy(owner)) trySet(DELETED_KEY, JSON.stringify([...new Set([...loadPendingDeletes(), id])]));
}

export function confirmDelete(owner: string, id: string) {
  if (ownedBy(owner)) trySet(DELETED_KEY, JSON.stringify(loadPendingDeletes().filter((d) => d !== id)));
}

/** Wipe stored conversations from this device (used when the user is confirmed
    logged out, so logged-out sessions leave nothing behind). */
export function clearConversations() {
  if (typeof window === "undefined") return;
  for (const key of [CONVERSATIONS_KEY, DELETED_KEY, OWNER_KEY]) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function titleFrom(text: string): string {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > 42 ? t.slice(0, 42) + "…" : t || "New conversation";
}
