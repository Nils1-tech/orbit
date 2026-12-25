"use client";

/* Cross-device history sync (client side). Talks to /api/conversations, which is
   auth-gated and DB-gated.

   Every chat remembers the server revision it is based on (`sync.rev`). An upload
   is accepted only on top of that revision; otherwise the server hands back its
   newer copy, and we merge the two and upload the result. Deletes always win. */

import type { SaveResult } from "./db";
import type { Conversation, Message, RemoteConversation } from "./types";

/** "off" = the server has no database. "error" = couldn't reach it; try again later. */
export type Failure = "off" | "error";

const BATCH_CHARS = 1_000_000; // keep each request well under the host's body limit

async function call(owner: string, path: string, init?: RequestInit): Promise<Record<string, unknown> | Failure> {
  try {
    const r = await fetch(`/api/conversations${path}`, {
      ...init,
      cache: "no-store",
      headers: { "Content-Type": "application/json", "X-Orbit-User": encodeURIComponent(owner) },
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) return "error";
    const d = await r.json();
    if (d?.synced === true) return d;
    return d?.synced === false ? "off" : "error";
  } catch {
    return "error";
  }
}

export async function fetchRemote(
  owner: string,
): Promise<{ conversations: RemoteConversation[]; deleted: string[]; complete: boolean } | Failure> {
  const d = await call(owner, "");
  if (typeof d === "string") return d;
  if (!Array.isArray(d.conversations) || !Array.isArray(d.deleted)) return "error";
  return { conversations: d.conversations, deleted: d.deleted, complete: d.complete === true };
}

/** Upload changed chats, reporting each batch's results as it completes. */
export async function pushRemote(
  owner: string,
  convs: Conversation[],
  onResults: (results: SaveResult[]) => void,
): Promise<Failure | null> {
  const batches: string[][] = [];
  let size = Infinity;
  for (const { sync, ...c } of convs) {
    const json = JSON.stringify({ ...c, baseRev: sync?.rev ?? 0 });
    if (size + json.length > BATCH_CHARS || batches[batches.length - 1].length >= 100) {
      batches.push([]);
      size = 0;
    }
    batches[batches.length - 1].push(json);
    size += json.length;
  }
  for (const batch of batches) {
    const d = await call(owner, "", { method: "PUT", body: `{"conversations":[${batch.join(",")}]}` });
    if (typeof d === "string") return d;
    if (!Array.isArray(d.results)) return "error";
    onResults(d.results as SaveResult[]);
  }
  return null;
}

export async function deleteRemote(owner: string, id: string): Promise<Failure | null> {
  const d = await call(owner, `?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  return typeof d === "string" ? d : null;
}

export function isDirty(c: Conversation): boolean {
  return !c.sync || c.sync.dirty; // chats saved before sync metadata existed count as unsent
}

export function markDirty(c: Conversation): Conversation {
  return { ...c, sync: { rev: c.sync?.rev ?? 0, ids: c.sync?.ids ?? [], dirty: true } };
}

/** `c` as it stands once the server holds `sent` at `rev`. Still dirty if the
    chat changed again while the upload was in flight. */
export function markSaved(c: Conversation, sent: Conversation, rev: number): Conversation {
  return { ...c, sync: { rev, ids: sent.messages.map((m) => m.id), dirty: c !== sent } };
}

export function fromRemote({ rev, ...c }: RemoteConversation): Conversation {
  return { ...c, sync: { rev, ids: c.messages.map((m) => m.id), dirty: false } };
}

const weight = (m: Message) => m.content.length + (m.error?.length ?? 0);

/** Combine a local copy with the server's.
    - No local changes: take the server's.
    - Both changed: keep messages added on either side, and drop a message only if
      one side removed it on purpose (it was in the revision both started from). */
export function mergeOne(local: Conversation, remote: RemoteConversation): Conversation {
  const theirs = fromRemote(remote);
  if (!isDirty(local)) return remote.rev > (local.sync?.rev ?? 0) ? theirs : local;
  if (local.sync?.rev === remote.rev) return local; // our changes sit on top of it already

  const base = new Set(local.sync?.ids ?? []);
  const mine = new Map(local.messages.map((m) => [m.id, m]));
  const remoteIds = new Set(remote.messages.map((m) => m.id));
  const messages = remote.messages
    .filter((m) => mine.has(m.id) || !base.has(m.id))
    .map((m) => {
      const l = mine.get(m.id);
      // Same message on both sides: the fuller one is the finished reply.
      return l && weight(l) > weight(m) ? l : m;
    })
    .concat(local.messages.filter((m) => !remoteIds.has(m.id) && !base.has(m.id)));

  const localIsNewer = local.updatedAt > remote.updatedAt;
  const { mode, effort } = localIsNewer ? local : remote;
  const same =
    mode === remote.mode &&
    effort === remote.effort &&
    messages.length === remote.messages.length &&
    messages.every((m, i) => m === remote.messages[i]);
  if (same) return theirs;
  return {
    ...theirs,
    mode,
    effort,
    messages,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
    sync: { ...theirs.sync!, dirty: true },
  };
}
