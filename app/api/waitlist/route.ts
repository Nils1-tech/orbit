import { NextRequest } from "next/server";
import { dbConfigured, ensureWaitlistSchema, addWaitlist, waitlistCount } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Premium-models / Pro waitlist. Captures interest so we can measure demand
   before building payments.

   Durable when DATABASE_URL (Neon) is set: signups are upserted into a `waitlist`
   table and survive restarts. With no DB it degrades to a best-effort in-memory
   count (resets on cold start) and a server-log line, so it never errors. */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Fallback store used only when no database is configured.
let memCount = 0;
const memSeen = new Set<string>();

export async function POST(req: NextRequest) {
  let body: { email?: string; model?: string; note?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const email = (body.email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 200) {
    return Response.json({ ok: false, error: "Please enter a valid email." }, { status: 400 });
  }
  const model = (body.model || "any").toString().slice(0, 60);
  const note = (body.note || "").toString().slice(0, 500);

  if (dbConfigured()) {
    try {
      await ensureWaitlistSchema();
      const count = await addWaitlist(email, model, note);
      return Response.json({ ok: true, count, stored: true });
    } catch (e) {
      // Fall through to in-memory so the user still gets a success response.
      console.error("[waitlist] db error:", e instanceof Error ? e.message : e);
    }
  }

  if (!memSeen.has(email)) {
    memSeen.add(email);
    memCount += 1;
  }
  console.log(`[waitlist] ${email} wants: ${model}`);
  return Response.json({ ok: true, count: memCount, stored: false });
}

export async function GET() {
  if (dbConfigured()) {
    try {
      await ensureWaitlistSchema();
      return Response.json({ ok: true, count: await waitlistCount(), stored: true });
    } catch {
      /* fall through */
    }
  }
  return Response.json({ ok: true, count: memCount, stored: false });
}
