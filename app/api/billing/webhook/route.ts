import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Billing webhook — STUB. Payments are intentionally NOT wired yet (owner
   decision: measure demand via the Pro waitlist first, then pick Razorpay for
   India or Stripe for global).

   When you wire a provider, this is the ONLY place that grants Pro:
     1. Read the raw body + signature header and VERIFY it against your webhook
        secret. Never trust an unverified body — anyone can POST here.
     2. Map the provider's customer/subscription to your Orbit user id.
     3. On an active subscription  → setUserPlan(userId, "pro").
        On cancel / payment failure → setUserPlan(userId, "free", "canceled").
     (setUserPlan lives in lib/db.ts.)

   Until then this endpoint verifies nothing and changes nothing — it only
   acknowledges, so a misconfigured provider can't silently upgrade anyone. */
export async function POST(_req: NextRequest) {
  return new Response(
    JSON.stringify({ ok: true, note: "Billing is not configured yet. No plan was changed." }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}
