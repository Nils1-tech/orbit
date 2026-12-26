"use client";

/* Cross-device history sync (client side). Talks to /api/conversations, which
   is auth-gated and DB-gated. If the user is logged out (401) or the server has
   no DATABASE_URL ({synced:false}), every function here no-ops and Orbit stays
   on localStorage — so this is safe to call unconditionally. */

import type { Conversation } from "./types";

/** Is someone signed in? null means we couldn't find out, which is NOT the same as signed
    out: callers wipe on-device chats on false, so a failed request must never read as false. */
export async function checkSignedIn(): Promise<boolean | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 1500));
    try {
      const r = await fetch("/api/auth/session", { cache: "no-store" });
      if (r.ok) return !!((await r.json()) as { user?: unknown } | null)?.user;
    } catch {
      /* offline or a bad response: try once more */
    }
  }
  return null;
}

type RemoteResult = { synced: boolean; conversations: Conversation[] };

/** Fetch the signed-in user's conversations. Returns null when not logged in. */
export async function fetchRemote(): Promise<RemoteResult | null> {
  try {
    const r = await fetch("/api/conversations", { cache: "no-store" });
    if (r.status === 401) return null; // not logged in server-side
    const d = await r.json();
    return { synced: !!d?.synced, conversations: Array.isArray(d?.conversations) ? d.conversations : [] };
  } catch {
    return null;
  }
}

/** Push the full local set up to the cloud (best-effort, fire-and-forget). */
export async function pushRemote(conversations: Conversation[]): Promise<void> {
  try {
    await fetch("/api/conversations", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversations }),
    });
  } catch {
    /* offline or logged out — local copy is the source of truth */
  }
}

/** Remove one conversation from the cloud (best-effort). */
export async function deleteRemote(id: string): Promise<void> {
  try {
    await fetch(`/api/conversations?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch {
    /* ignore */
  }
}

/** Merge local + remote by id, newest updatedAt wins. Sorted newest-first. */
export function mergeConversations(local: Conversation[], remote: Conversation[]): Conversation[] {
  const byId = new Map<string, Conversation>();
  for (const c of remote) if (c && typeof c.id === "string") byId.set(c.id, c);
  for (const c of local) {
    if (!c || typeof c.id !== "string") continue;
    const existing = byId.get(c.id);
    if (!existing || (c.updatedAt || 0) > (existing.updatedAt || 0)) byId.set(c.id, c);
  }
  return [...byId.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}
