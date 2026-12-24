"use client";

/* Sign-in check for the chat page (client side).

   Orbit keeps chats on a device only while the user is signed in, and wipes them
   when the user is signed out. That wipe must happen ONLY when the server has
   clearly said "nobody is signed in". A network blip, a 5xx, or a non-JSON error
   page is NOT a sign-out — treating it as one used to erase a device's saved
   chats. So this check has three answers:

     "signed-in"  → the server confirmed a user.
     "signed-out" → the server answered and confirmed there is no user
                    (or login isn't set up on this server at all).
     "unknown"    → we couldn't get a clear answer. Callers must leave stored
                    chats alone (don't load-and-save, don't wipe). */

export type SignInState = "signed-in" | "signed-out" | "unknown";

export type ServerStatus = {
  modelConnected: boolean;
  searchConnected: boolean;
  authConfigured?: boolean;
};

export type SignInCheck = { status: ServerStatus | null; signIn: SignInState };

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

/** GET a JSON endpoint. Returns { ok:false } on network error, non-2xx, or bad JSON. */
async function getJson(fetcher: Fetcher, url: string): Promise<{ ok: true; data: unknown } | { ok: false }> {
  try {
    const r = await fetcher(url, { cache: "no-store" });
    if (!r.ok) return { ok: false };
    return { ok: true, data: await r.json() };
  } catch {
    return { ok: false };
  }
}

/** One attempt at working out the server status and whether a user is signed in. */
export async function checkSignInOnce(fetcher: Fetcher = fetch): Promise<SignInCheck> {
  const st = await getJson(fetcher, "/api/status");
  if (!st.ok || !st.data || typeof st.data !== "object") return { status: null, signIn: "unknown" };
  const status = st.data as ServerStatus;

  // Login isn't set up on this server, so nobody can be signed in.
  if (!status.authConfigured) return { status, signIn: "signed-out" };

  const sess = await getJson(fetcher, "/api/auth/session");
  if (!sess.ok) return { status, signIn: "unknown" };
  // NextAuth answers `null` (or `{}`) when nobody is signed in.
  const user = sess.data && typeof sess.data === "object" ? (sess.data as { user?: unknown }).user : undefined;
  return { status, signIn: user ? "signed-in" : "signed-out" };
}

/** Check sign-in, retrying a couple of times when the answer is unclear. */
export async function checkSignIn(
  fetcher: Fetcher = fetch,
  delaysMs: number[] = [800, 2000],
): Promise<SignInCheck> {
  let res = await checkSignInOnce(fetcher);
  for (const d of delaysMs) {
    if (res.signIn !== "unknown") break;
    await new Promise((r) => setTimeout(r, d));
    const next = await checkSignInOnce(fetcher);
    // Keep a status we already got if the retry lost it.
    res = { status: next.status || res.status, signIn: next.signIn };
  }
  return res;
}
