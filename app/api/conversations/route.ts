/* Cross-device history sync. Auth-gated and DB-gated:
   - not logged in          -> 401
   - no DATABASE_URL        -> { synced: false } (chats stay on the device)
   - database unreachable   -> 503 (the device keeps its changes and retries)
   - logged in + DB         -> real read/write keyed by the signed-in user's id

   The browser names the account it thinks it's syncing in X-Orbit-User. If the
   session now belongs to someone else (account switched in another tab) we answer
   409, so one account's chats never land in another's. */

import { auth } from "@/auth";
import {
  dbConfigured,
  ensureSchema,
  listConversations,
  saveConversation,
  deleteConversation,
  type SaveResult,
} from "@/lib/db";
import type { Conversation } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function currentUserId(): Promise<string | null> {
  try {
    const session = await auth();
    const u = session?.user as { id?: string; email?: string } | undefined;
    return u?.id || u?.email || null;
  } catch {
    // Auth not configured (no AUTH_SECRET) → treat as logged out.
    return null;
  }
}

/** Shared gate: runs `work` for a signed-in user with a reachable database. */
async function withUser(req: Request, work: (userId: string) => Promise<object>): Promise<Response> {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "auth" }, { status: 401 });
  const expected = req.headers.get("x-orbit-user");
  if (expected && expected !== encodeURIComponent(userId)) {
    return Response.json({ error: "account" }, { status: 409 });
  }
  if (!dbConfigured()) return Response.json({ synced: false });
  try {
    await ensureSchema();
    return Response.json({ synced: true, ...(await work(userId)) });
  } catch (e) {
    console.error("[conversations] database error", e instanceof Error ? e.message : e);
    return Response.json({ error: "database" }, { status: 503 });
  }
}

export async function GET(req: Request) {
  return withUser(req, (userId) => listConversations(userId));
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => ({}));
  const items = (Array.isArray(body?.conversations) ? body.conversations : []).slice(0, 300) as (Conversation & {
    baseRev?: number;
  })[];
  return withUser(req, async (userId) => {
    const results: SaveResult[] = [];
    for (const c of items) {
      if (!c || typeof c.id !== "string") continue;
      results.push(await saveConversation(userId, c, Number(c.baseRev) || 0));
    }
    return { results };
  });
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  return withUser(req, async (userId) => {
    if (id) await deleteConversation(userId, id);
    return {};
  });
}
