/* Small helpers shared by API routes. */

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "anon";
}

/** The caller's time zone, so "today" is right for them. Vercel sets this header. */
export function callerTimeZone(req: Request): string {
  const tz = req.headers.get("x-vercel-ip-timezone") || "UTC";
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

/** Best-effort abuse guard, per server instance. Returns true when the caller is over the limit. */
export function makeThrottle(limit: number, windowMs: number): (key: string) => boolean {
  const hits = new Map<string, number[]>();
  return (key) => {
    const now = Date.now();
    if (hits.size > 5_000) for (const [k, t] of hits) if (now - (t.at(-1) ?? 0) > windowMs) hits.delete(k);
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    recent.push(now);
    hits.set(key, recent);
    return recent.length > limit;
  };
}
