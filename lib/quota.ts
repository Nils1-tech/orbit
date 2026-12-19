/* Daily message quota — server only.

   Two layers, picked automatically:
   1. DURABLE (signed-in user + DATABASE_URL): counts in Neon, survives restarts
      and works across devices.
   2. FALLBACK (logged-out, or no DB): a best-effort in-memory per-day counter
      keyed by user or IP. Resets on cold start — honest, soft limit only.

   Days are UTC. Greetings/instant replies never reach here (they cost nothing),
   and sample mode (no provider key) is not metered by the caller. */

import { dbConfigured, ensureUsageSchema, getUsageCount, incrUsage } from "./db";
import type { Plan } from "./plans";

function today(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

// In-memory fallback: key -> { day, n }. Bounded by distinct keys per instance.
const mem = new Map<string, { day: string; n: number }>();
function memCount(key: string): number {
  const rec = mem.get(key);
  const d = today();
  if (!rec || rec.day !== d) return 0;
  return rec.n;
}
function memIncr(key: string): number {
  const d = today();
  const rec = mem.get(key);
  if (!rec || rec.day !== d) {
    mem.set(key, { day: d, n: 1 });
    return 1;
  }
  rec.n += 1;
  return rec.n;
}

export type Usage = {
  used: number;
  limit: number;
  remaining: number;
  /** true = counted durably in the DB; false = best-effort in-memory. */
  durable: boolean;
};

type Opts = { userId: string | null; ip: string; plan: Plan };

/** Read usage without consuming (for /api/plan). */
export async function peekUsage({ userId, ip, plan }: Opts): Promise<Usage> {
  const limit = plan.dailyMessages;
  if (userId && dbConfigured()) {
    try {
      await ensureUsageSchema();
      const used = await getUsageCount(userId, today());
      return { used, limit, remaining: Math.max(0, limit - used), durable: true };
    } catch {
      /* fall through to memory */
    }
  }
  const used = memCount(userId ? `u:${userId}` : `ip:${ip}`);
  return { used, limit, remaining: Math.max(0, limit - used), durable: false };
}

/** Consume one message if under the limit. ok=false means already at the cap
    (nothing is consumed in that case). */
export async function consume({ userId, ip, plan }: Opts): Promise<Usage & { ok: boolean }> {
  const limit = plan.dailyMessages;
  if (userId && dbConfigured()) {
    try {
      await ensureUsageSchema();
      const used = await getUsageCount(userId, today());
      if (used >= limit) return { ok: false, used, limit, remaining: 0, durable: true };
      const now = await incrUsage(userId, today());
      return { ok: true, used: now, limit, remaining: Math.max(0, limit - now), durable: true };
    } catch {
      /* fall through to memory */
    }
  }
  const key = userId ? `u:${userId}` : `ip:${ip}`;
  const used = memCount(key);
  if (used >= limit) return { ok: false, used, limit, remaining: 0, durable: false };
  const now = memIncr(key);
  return { ok: true, used: now, limit, remaining: Math.max(0, limit - now), durable: false };
}
