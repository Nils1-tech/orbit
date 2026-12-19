"use client";

/* Self-contained auth control. Deliberately does NOT use <SessionProvider> /
   useSession: it reads session state from /api/auth/session directly and only
   AFTER /api/status confirms login is configured. So when login isn't set up,
   nothing renders and no auth endpoints are hit — login stays truly optional. */

import { useEffect, useRef, useState } from "react";
import { signIn, signOut } from "next-auth/react";
import { LogIn, LogOut, ChevronDown } from "lucide-react";

type SessionUser = { name?: string | null; email?: string | null; image?: string | null };

export default function AuthButton({ variant = "chat" }: { variant?: "chat" | "nav" }) {
  const [enabled, setEnabled] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let on = true;
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => {
        if (!on || !d?.authConfigured) return;
        setEnabled(true);
        return fetch("/api/auth/session")
          .then((r) => r.json())
          .then((s) => {
            if (on && s && s.user) setUser(s.user as SessionUser);
          })
          .catch(() => {});
      })
      .catch(() => {});
    return () => {
      on = false;
    };
  }, []);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  if (!enabled) return null;

  if (!user) {
    return (
      <button
        onClick={() => signIn("google")}
        className={variant === "nav" ? "btn-ghost" : "btn-outline py-2 text-sm"}
        title="Sign in with Google"
      >
        <LogIn className="h-4 w-4" />
        <span>Sign in</span>
      </button>
    );
  }

  const label = user.name || user.email || "Account";
  const initial = (label[0] || "U").toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-full border border-line bg-paper-raised py-1 pl-1 pr-2 text-sm transition hover:shadow-soft"
        title={label}
      >
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.image} alt="" className="h-7 w-7 rounded-full" referrerPolicy="no-referrer" />
        ) : (
          <span className="grid h-7 w-7 place-items-center rounded-full bg-clay-500 text-xs font-semibold text-white">
            {initial}
          </span>
        )}
        <ChevronDown className="h-4 w-4 text-ink-faint" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-paper-raised shadow-lift">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-medium text-ink">{user.name || "Signed in"}</p>
            {user.email && <p className="truncate text-xs text-ink-faint">{user.email}</p>}
          </div>
          <button
            onClick={() => signOut()}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-ink-soft transition hover:bg-paper-sunk"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
