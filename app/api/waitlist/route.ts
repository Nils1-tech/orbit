import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Premium-models waitlist. Captures interest in GPT / Claude / paid models so we
   can measure demand before paying for anything.

   NOTE: this logs the signup (visible in server logs) and acknowledges it, but does
   NOT durably store emails yet — that needs a database (Supabase) or a form service.
   Wiring that is the next step; until then treat the count as best-effort. */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Best-effort in-memory count (resets on cold start). Real storage = Supabase later.
let count = 0;
const seen = new Set<string>();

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

  if (!seen.has(email)) {
    seen.add(email);
    count += 1;
  }
  // Visible in Vercel logs so the owner can see interest until a DB is wired.
  console.log(`[waitlist] ${email} wants: ${model}`);

  return Response.json({ ok: true, count });
}

export async function GET() {
  return Response.json({ ok: true, count });
}
