/* Resolve the current caller + their plan — server only.

   Plan resolution order (first match wins):
   1. ORBIT_PRO_EMAILS (comma-separated) — lets the owner mark specific accounts
      as Pro before payments exist, so Pro is real for testing.
   2. subscriptions table (Neon) — set by the billing webhook once payments wire.
   3. default → free.

   Everything degrades safely: logged-out, auth-not-configured, or no-DB callers
   simply resolve to a null user on the Free plan. */

import { auth, authConfigured } from "@/auth";
import { dbConfigured, getUserPlan } from "./db";
import { getPlan, DEFAULT_PLAN, type Plan } from "./plans";

const proEmails = (process.env.ORBIT_PRO_EMAILS || "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export type Caller = { userId: string | null; email: string | null; plan: Plan };

export async function resolveCaller(): Promise<Caller> {
  let userId: string | null = null;
  let email: string | null = null;

  if (authConfigured()) {
    try {
      const session = await auth();
      const u = session?.user as { id?: string; email?: string } | undefined;
      userId = u?.id ?? null;
      email = u?.email ?? null;
    } catch {
      /* not signed in / auth error → treat as anonymous */
    }
  }

  let planId: string = DEFAULT_PLAN;
  if (email && proEmails.includes(email.toLowerCase())) {
    planId = "pro";
  } else if (userId && dbConfigured()) {
    try {
      planId = await getUserPlan(userId);
    } catch {
      /* default */
    }
  }

  return { userId, email, plan: getPlan(planId) };
}
