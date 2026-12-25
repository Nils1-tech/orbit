/* Plans — the single source of truth for freemium limits.

   Owner-editable: change prices, daily limits, or which effort levels each plan
   unlocks RIGHT HERE and the whole app (pricing page, effort dial, quota
   enforcement, /api/plan) follows. Nothing else needs to change.

   Honesty (CLAUDE.md): limits are finite numbers — never "unlimited". Pro is a
   high-but-bounded cap so costs stay predictable.

   LAUNCH SWITCH — METERED: while false, Orbit is free for everyone: the daily
   message limit is NOT enforced, every effort level is open, and the UI hides the
   usage meter / Pro locks / pricing. A per-IP abuse throttle still protects costs
   (app/api/chat). Flip to true to bring the per-plan daily caps back. */

import type { EffortId } from "./models";

export const METERED = false;

export type PlanId = "free" | "pro";

export type Plan = {
  id: PlanId;
  name: string;
  /** Price per month in `currency`. 0 = free. */
  price: number;
  currency: string; // display symbol
  period: string; // "" for free, "/mo" for paid
  tagline: string;
  /** Messages a user may send per day (resets at UTC midnight). Finite by design. */
  dailyMessages: number;
  /** Which effort levels this plan can use. */
  allowedEfforts: EffortId[];
  /** Max messages kept in one conversation request (longer chats for Pro). */
  maxConversationMessages: number;
  features: string[];
  highlight?: boolean;
  cta: string;
};

/** Display currency. Owner is India-first; change the symbol + prices together. */
export const CURRENCY = "₹";

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    price: 0,
    currency: CURRENCY,
    period: "",
    tagline: "Everything you need to get going — no card, no catch.",
    dailyMessages: 25,
    // Free-for-all launch: all effort levels open to everyone (METERED is off, so
    // the daily cap above is not enforced either).
    allowedEfforts: ["quick", "balanced", "smart", "max"],
    maxConversationMessages: 100,
    features: [
      "All free models (Llama, Gemini, DeepSeek, Qwen, Mistral…)",
      "Quick, Balanced & Smart effort levels",
      "Guided modes: Everyday, Research, Study",
      "Saved history when you sign in + the token-saver that keeps you cheap",
      "Cross-device sync when you sign in",
    ],
    cta: "Start free",
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: 499,
    currency: CURRENCY,
    period: "/mo",
    tagline: "For daily drivers and power users who want the most out of Orbit.",
    // 300/day bounds worst-case cost (a realistic heavy user does ~50-100/day)
    // while staying generous. Raise only if the models stay free/cheap.
    dailyMessages: 300,
    allowedEfforts: ["quick", "balanced", "smart", "max"],
    maxConversationMessages: 100,
    features: [
      "Everything in Free",
      "Max effort — Orbit's deepest reasoning",
      "300 messages a day",
      "Longer conversations (more context kept)",
      "Premium models (GPT / Claude) with your own key (BYOK)",
      "Priority during busy times",
    ],
    highlight: true,
    cta: "Join the Pro waitlist",
  },
};

export const DEFAULT_PLAN: PlanId = "free";

export const PLAN_LIST: Plan[] = [PLANS.free, PLANS.pro];

export function getPlan(id: string | undefined | null): Plan {
  return PLANS[(id as PlanId)] ?? PLANS[DEFAULT_PLAN];
}

export function effortAllowed(plan: Plan, effort: EffortId): boolean {
  return plan.allowedEfforts.includes(effort);
}
