import { NextRequest } from "next/server";
import { resolveCaller } from "@/lib/account";
import { peekUsage } from "@/lib/quota";
import { METERED } from "@/lib/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The caller's plan + today's usage, so the UI can show the meter and gate
    effort levels. No consumption happens here. */
export async function GET(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "anon";

  const { userId, plan } = await resolveCaller();
  // Free-for-all launch (METERED=false): don't surface a daily limit. limit:0 tells
  // the UI there's no cap, so it hides the meter and the Pro/Max locks.
  const usage = METERED
    ? await peekUsage({ userId, ip, plan })
    : { used: 0, limit: 0, remaining: 0, durable: false };

  return Response.json({
    plan: plan.id,
    planName: plan.name,
    metered: METERED,
    allowedEfforts: plan.allowedEfforts,
    used: usage.used,
    limit: usage.limit,
    remaining: usage.remaining,
    durable: usage.durable,
    authed: !!userId,
  });
}
