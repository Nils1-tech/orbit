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
