/* Cross-device history sync. Auth-gated and DB-gated, so it degrades cleanly:
   - not logged in  -> 401 (client keeps using localStorage only)
   - no DATABASE_URL -> { synced: false } (client keeps using localStorage only)
   - logged in + DB  -> real read/write keyed by the signed-in user's id */

import { auth } from "@/auth";
import {
  dbConfigured,
  ensureSchema,
  listConversations,
  upsertConversations,
  deleteConversation,
} from "@/lib/db";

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

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "auth" }, { status: 401 });
  if (!dbConfigured()) return Response.json({ synced: false, conversations: [] });
  try {
    await ensureSchema();
    const conversations = await listConversations(userId);
    return Response.json({ synced: true, conversations });
  } catch {
    return Response.json({ synced: false, conversations: [] });
  }
}

export async function PUT(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "auth" }, { status: 401 });
  if (!dbConfigured()) return Response.json({ synced: false });
  const body = await req.json().catch(() => ({}));
  const conversations = Array.isArray(body?.conversations) ? body.conversations : [];
  try {
    await ensureSchema();
    await upsertConversations(userId, conversations);
    return Response.json({ ok: true, synced: true });
  } catch {
    return Response.json({ synced: false });
  }
}

export async function DELETE(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "auth" }, { status: 401 });
  if (!dbConfigured()) return Response.json({ synced: false });
  const id = new URL(req.url).searchParams.get("id");
  try {
    if (id) {
      await ensureSchema();
      await deleteConversation(userId, id);
    }
    return Response.json({ ok: true, synced: true });
  } catch {
    return Response.json({ synced: false });
  }
}
