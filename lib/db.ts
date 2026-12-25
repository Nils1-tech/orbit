/* Server-only cloud persistence (Neon Postgres) for cross-device history.

   OPTIONAL and self-activating: when DATABASE_URL is unset, dbConfigured() is
   false and the app stays on localStorage only (no errors). When set, logged-in
   users' conversations sync here. NOT Supabase (owner decision) — Neon's
   serverless driver, which is ideal for Vercel's serverless functions.

   Set DATABASE_URL to a Neon connection string (the pooled URL):
     https://neon.tech → project → Connection string. */

import { neon } from "@neondatabase/serverless";
import type { Conversation, RemoteConversation } from "./types";

const url = process.env.DATABASE_URL;
const LIST_LIMIT = 500;
const MAX_CONVERSATION_CHARS = 1_000_000;

export function dbConfigured(): boolean {
  return !!url;
}

let _sql: ReturnType<typeof neon> | null = null;
function client() {
  if (!url) throw new Error("DATABASE_URL not set");
  if (!_sql) _sql = neon(url);
  return _sql;
}

// Create the table once per warm instance (idempotent; retried on failure).
let _schema: Promise<void> | null = null;
export function ensureSchema(): Promise<void> {
  if (!_schema) {
    const sql = client();
    _schema = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS conversations (
        id text PRIMARY KEY,
        user_id text NOT NULL,
        title text NOT NULL DEFAULT '',
        mode text NOT NULL DEFAULT 'everyday',
        effort text NOT NULL DEFAULT 'balanced',
        messages jsonb NOT NULL DEFAULT '[]'::jsonb,
        created_at bigint NOT NULL DEFAULT 0,
        updated_at bigint NOT NULL DEFAULT 0
      )`;
      await sql`CREATE INDEX IF NOT EXISTS conversations_user_idx
        ON conversations (user_id, updated_at DESC)`;
      // rev: bumped on every accepted write, so a stale device can be detected.
      // deleted_at: non-zero marks a deleted chat. The row stays (emptied) so a
      // device that still has a copy can't bring the chat back.
      await sql`ALTER TABLE conversations
        ADD COLUMN IF NOT EXISTS rev integer NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS deleted_at bigint NOT NULL DEFAULT 0`;
    })().catch((e) => {
      _schema = null; // allow a later retry
      throw e;
    });
  }
  return _schema;
}

function toRemote(r: Record<string, unknown>): RemoteConversation {
  return {
    id: String(r.id),
    title: String(r.title ?? ""),
    mode: String(r.mode ?? "everyday"),
    effort: String(r.effort ?? "balanced"),
    messages: Array.isArray(r.messages) ? r.messages : [],
    createdAt: Number(r.created_at) || 0,
    updatedAt: Number(r.updated_at) || 0,
    rev: Number(r.rev) || 0,
  } as RemoteConversation;
}

/** The user's conversations (newest 500) plus the ids of every one they deleted. */
export async function listConversations(
  userId: string,
): Promise<{ conversations: RemoteConversation[]; deleted: string[]; complete: boolean }> {
  const sql = client();
  const rows = (await sql`
    SELECT id, title, mode, effort, messages, created_at, updated_at, rev
    FROM conversations WHERE user_id = ${userId} AND deleted_at = 0
    ORDER BY updated_at DESC LIMIT ${LIST_LIMIT}
  `) as Record<string, unknown>[];
  // Read after the list, so a chat deleted in between is reported as deleted.
  const gone = (await sql`
    SELECT id FROM conversations WHERE user_id = ${userId} AND deleted_at > 0
  `) as Record<string, unknown>[];
  return {
    conversations: rows.map(toRemote),
    deleted: gone.map((r) => String(r.id)),
    complete: rows.length < LIST_LIMIT, // false when older chats were left out
  };
}

/** Outcome of one upload:
 *  saved    — accepted; `rev` is the new server revision.
 *  conflict — the server has changes this device hasn't seen; `remote` is its copy.
 *  deleted  — the chat was deleted on another device, so it stays deleted.
 *  rejected — it can't be stored (malformed or too large). */
export type SaveResult =
  | { id: string; status: "saved"; rev: number }
  | { id: string; status: "conflict"; remote: RemoteConversation }
  | { id: string; status: "deleted" }
  | { id: string; status: "rejected" };

/** Save one conversation, but only on top of the revision the device last saw
    (`baseRev`). The check and the write are one statement, so two devices saving
    at once can't silently overwrite each other. */
export async function saveConversation(
  userId: string,
  c: Conversation,
  baseRev: number,
): Promise<SaveResult> {
  const sql = client();
  const { id } = c;
  const messages = JSON.stringify(Array.isArray(c.messages) ? c.messages : []);
  if (messages.length > MAX_CONVERSATION_CHARS) return { id, status: "rejected" };
  let saved: Record<string, unknown>[];
  try {
    saved = (await sql`
      INSERT INTO conversations (id, user_id, title, mode, effort, messages, created_at, updated_at)
      VALUES (${id}, ${userId}, ${c.title ?? ""}, ${c.mode ?? "everyday"},
              ${c.effort ?? "balanced"}, ${messages}::jsonb,
              ${c.createdAt ?? Date.now()}, ${c.updatedAt ?? Date.now()})
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title, mode = EXCLUDED.mode, effort = EXCLUDED.effort,
        messages = EXCLUDED.messages, updated_at = EXCLUDED.updated_at,
        rev = conversations.rev + 1
      WHERE conversations.user_id = EXCLUDED.user_id
        AND conversations.deleted_at = 0
        AND conversations.rev = ${baseRev}
      RETURNING rev
    `) as Record<string, unknown>[];
  } catch (e) {
    // Class 22 = the data itself is unstorable. One bad chat mustn't block the rest.
    if (String((e as { code?: string })?.code ?? "").startsWith("22")) return { id, status: "rejected" };
    throw e;
  }
  if (saved[0]) return { id, status: "saved", rev: Number(saved[0].rev) };

  const rows = (await sql`
    SELECT id, title, mode, effort, messages, created_at, updated_at, rev, deleted_at
    FROM conversations WHERE id = ${id} AND user_id = ${userId}
  `) as Record<string, unknown>[];
  if (!rows[0]) return { id, status: "rejected" }; // the id belongs to someone else
  if (Number(rows[0].deleted_at) > 0) return { id, status: "deleted" };
  return { id, status: "conflict", remote: toRemote(rows[0]) };
}

/** Delete for good: drop the content and keep an empty marker row. The marker is
    written even if the chat was never uploaded, in case an upload is on its way. */
export async function deleteConversation(userId: string, id: string): Promise<void> {
  const sql = client();
  const now = Date.now();
  await sql`
    INSERT INTO conversations (id, user_id, deleted_at) VALUES (${id}, ${userId}, ${now})
    ON CONFLICT (id) DO UPDATE SET
      title = '', messages = '[]'::jsonb, deleted_at = EXCLUDED.deleted_at,
      rev = conversations.rev + 1
    WHERE conversations.user_id = EXCLUDED.user_id AND conversations.deleted_at = 0
  `;
}

/* ============================================================
   Freemium: durable daily usage + subscription plan.

   Both are OPTIONAL like the rest of this module — they only run when
   DATABASE_URL is set AND the caller is signed in. Logged-out or no-DB callers
   fall back to the in-memory per-day counter in lib/quota.ts.
   ============================================================ */

let _usageSchema: Promise<void> | null = null;
export function ensureUsageSchema(): Promise<void> {
  if (!_usageSchema) {
    const sql = client();
    _usageSchema = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS usage_daily (
        user_id text NOT NULL,
        day date NOT NULL,
        count integer NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, day)
      )`;
      await sql`CREATE TABLE IF NOT EXISTS subscriptions (
        user_id text PRIMARY KEY,
        plan text NOT NULL DEFAULT 'free',
        status text NOT NULL DEFAULT 'active',
        updated_at bigint NOT NULL DEFAULT 0
      )`;
    })().catch((e) => {
      _usageSchema = null; // allow a later retry
      throw e;
    });
  }
  return _usageSchema;
}

/** Messages a user has sent on a given UTC day (YYYY-MM-DD). */
export async function getUsageCount(userId: string, day: string): Promise<number> {
  const sql = client();
  const rows = (await sql`
    SELECT count FROM usage_daily WHERE user_id = ${userId} AND day = ${day}
  `) as Record<string, unknown>[];
  return rows[0] ? Number(rows[0].count) || 0 : 0;
}

/** Atomically add one to the day's count and return the new value. */
export async function incrUsage(userId: string, day: string): Promise<number> {
  const sql = client();
  const rows = (await sql`
    INSERT INTO usage_daily (user_id, day, count) VALUES (${userId}, ${day}, 1)
    ON CONFLICT (user_id, day) DO UPDATE SET count = usage_daily.count + 1
    RETURNING count
  `) as Record<string, unknown>[];
  return rows[0] ? Number(rows[0].count) || 0 : 0;
}

/** The user's plan id ("free" | "pro"); defaults to "free" when no active row. */
export async function getUserPlan(userId: string): Promise<string> {
  const sql = client();
  const rows = (await sql`
    SELECT plan, status FROM subscriptions WHERE user_id = ${userId}
  `) as Record<string, unknown>[];
  if (rows[0] && String(rows[0].status) === "active") return String(rows[0].plan || "free");
  return "free";
}

/** Set/clear a user's plan. Call this from the billing webhook once payments
    are wired (and ONLY after verifying the provider's signature). */
export async function setUserPlan(userId: string, plan: string, status = "active"): Promise<void> {
  const sql = client();
  await sql`
    INSERT INTO subscriptions (user_id, plan, status, updated_at)
    VALUES (${userId}, ${plan}, ${status}, ${Date.now()})
    ON CONFLICT (user_id) DO UPDATE SET
      plan = EXCLUDED.plan, status = EXCLUDED.status, updated_at = EXCLUDED.updated_at
  `;
}

/* ============================================================
   Waitlist: durable interest capture (so demand is actually measurable).
   Optional like the rest — only runs when DATABASE_URL is set; otherwise the
   route falls back to a best-effort in-memory count.
   ============================================================ */

let _waitlistSchema: Promise<void> | null = null;
export function ensureWaitlistSchema(): Promise<void> {
  if (!_waitlistSchema) {
    const sql = client();
    _waitlistSchema = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS waitlist (
        email text PRIMARY KEY,
        model text NOT NULL DEFAULT 'any',
        note text NOT NULL DEFAULT '',
        created_at bigint NOT NULL DEFAULT 0,
        updated_at bigint NOT NULL DEFAULT 0
      )`;
    })().catch((e) => {
      _waitlistSchema = null; // allow a later retry
      throw e;
    });
  }
  return _waitlistSchema;
}

/** Record interest; upserts on email (keeps first created_at). Returns total signups. */
export async function addWaitlist(email: string, model: string, note: string): Promise<number> {
  const sql = client();
  const now = Date.now();
  await sql`
    INSERT INTO waitlist (email, model, note, created_at, updated_at)
    VALUES (${email}, ${model}, ${note}, ${now}, ${now})
    ON CONFLICT (email) DO UPDATE SET
      model = EXCLUDED.model, note = EXCLUDED.note, updated_at = EXCLUDED.updated_at
  `;
  const rows = (await sql`SELECT count(*)::int AS n FROM waitlist`) as Record<string, unknown>[];
  return rows[0] ? Number(rows[0].n) || 0 : 0;
}

/** Total number of unique waitlist signups. */
export async function waitlistCount(): Promise<number> {
  const sql = client();
  const rows = (await sql`SELECT count(*)::int AS n FROM waitlist`) as Record<string, unknown>[];
  return rows[0] ? Number(rows[0].n) || 0 : 0;
}
