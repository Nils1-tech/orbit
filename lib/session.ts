"use client";

/* Who is signed in, as far as this browser can tell. "unknown" is deliberately
   separate from "out": a failed or odd response (offline, server error, captive
   portal page) says nothing about the user, and must never be treated as a
   sign-out — signing out erases this device's chats. */

export type SessionState =
  | { state: "in"; userId: string }
  | { state: "out" }
  | { state: "unknown" };

export async function checkSession(): Promise<SessionState> {
  try {
    const r = await fetch("/api/auth/session", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return { state: "unknown" };
    const s = await r.json();
    // Auth.js answers exactly `null` when there is no session.
    if (s === null) return { state: "out" };
    const userId = s?.user?.id || s?.user?.email;
    return typeof userId === "string" && userId ? { state: "in", userId } : { state: "unknown" };
  } catch {
    return { state: "unknown" };
  }
}
