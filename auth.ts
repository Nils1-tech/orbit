/* Auth.js (NextAuth v5) — OPTIONAL Google sign-in.

   Orbit works fully without an account. Login only "turns on" when a secret and
   Google OAuth credentials are present on the server, so a fresh deploy with no
   keys behaves exactly as before (no sign-in UI, no errors). Sessions are JWT
   (signed cookie) — no database is needed just to log in. A cloud DB (Neon) is
   added later only to sync saved conversations across devices.

   Required env to enable login (set on the server / Vercel):
     AUTH_SECRET            — a random string (openssl rand -base64 32)
     AUTH_GOOGLE_ID         — Google OAuth client id
     AUTH_GOOGLE_SECRET     — Google OAuth client secret
   (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / NEXTAUTH_SECRET are also accepted.) */

import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

const googleId = process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID;
const googleSecret = process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET;
const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;

/** True only when login is fully configured. The UI reads this (via /api/status)
    so the sign-in button appears only when it will actually work. */
export function authConfigured(): boolean {
  return !!(secret && googleId && googleSecret);
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  secret,
  session: { strategy: "jwt" },
  providers:
    googleId && googleSecret
      ? [Google({ clientId: googleId, clientSecret: googleSecret })]
      : [],
  callbacks: {
    // Carry a stable user id (Google "sub") into the session, so later features
    // (cross-device history, quotas) can key data to the user.
    async jwt({ token, profile }) {
      if (profile?.sub) (token as Record<string, unknown>).uid = profile.sub;
      return token;
    },
    async session({ session, token }) {
      const uid = (token as Record<string, unknown>).uid;
      if (session.user && typeof uid === "string") {
        (session.user as { id?: string }).id = uid;
      }
      return session;
    },
  },
});
