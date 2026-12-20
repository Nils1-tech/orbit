/* Server-only cloud persistence (Neon Postgres) for cross-device history.

   OPTIONAL and self-activating: when DATABASE_URL is unset, dbConfigured() is
   false and the app stays on localStorage only (no errors). When set, logged-in
   users' conversations sync here. NOT Supabase (owner decision) — Neon's
   serverless driver, which is ideal for Vercel's serverless functions.

   Set DATABASE_URL to a Neon connection string (the pooled URL):
     https://neon.tech → project → Connection string. */

import { neon } from "@neondatabase/serverless";
import type { Conversation } from "./types";

const url = process.env.DATABASE_URL;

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
    })().catch((e) => {
      _schema = null; // allow a later retry
      throw e;
    });
  }
  return _schema;
}

export async function listConversations(userId: string): Promise<Conversation[]> {
  const sql = client();
  const rows = (await sql`
    SELECT id, title, mode, effort, messages, created_at, updated_at
    FROM conversations WHERE user_id = ${userId}
    ORDER BY updated_at DESC LIMIT 500
  `) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title ?? ""),
    mode: String(r.mode ?? "everyday"),
    effort: String(r.effort ?? "balanced"),
    messages: Array.isArray(r.messages) ? r.messages : [],
    createdAt: Number(r.created_at) || 0,
    updatedAt: Number(r.updated_at) || 0,
  })) as Conversation[];
}

export async function upsertConversations(userId: string, convs: Conversation[]): Promise<void> {
  const sql = client();
  for (const c of convs.slice(0, 300)) {
    if (!c || typeof c.id !== "string") continue;
    const messages = JSON.stringify(Array.isArray(c.messages) ? c.messages : []);
    if (messages.length > 1_000_000) continue; // skip pathologically large rows
    await sql`
      INSERT INTO conversations (id, user_id, title, mode, effort, messages, created_at, updated_at)
      VALUES (${c.id}, ${userId}, ${c.title ?? ""}, ${c.mode ?? "everyday"},
              ${c.effort ?? "balanced"}, ${messages}::jsonb,
              ${c.createdAt ?? Date.now()}, ${c.updatedAt ?? Date.now()})
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title, mode = EXCLUDED.mode, effort = EXCLUDED.effort,
        messages = EXCLUDED.messages, updated_at = EXCLUDED.updated_at
      WHERE conversations.user_id = EXCLUDED.user_id
    `;
  }
}

export async function deleteConversation(userId: string, id: string): Promise<void> {
  const sql = client();
  await sql`DELETE FROM conversations WHERE id = ${id} AND user_id = ${userId}`;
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
