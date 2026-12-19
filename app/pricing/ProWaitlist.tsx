"use client";

import { useState } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";

/* Pro CTA. Payments aren't wired yet (owner decision), so the honest action is
   to collect interest. Reuses the existing /api/waitlist endpoint, tagged with
   the Pro plan. No card is taken; nothing is charged. */
export default function ProWaitlist() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (state === "sending") return;
    setState("sending");
    setMsg("");
    try {
      const r = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, model: "Orbit Pro" }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) {
        setState("error");
        setMsg(data.error || "Something went wrong. Please try again.");
        return;
      }
      setState("done");
    } catch {
      setState("error");
      setMsg("Network error — please try again.");
    }
  }

  if (state === "done") {
    return (
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-sage-300 bg-sage-100 px-3.5 py-2.5 text-sm text-sage-700">
        <Check className="h-4 w-4 shrink-0" />
        You&apos;re on the Pro waitlist — we&apos;ll email you when it opens.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-2">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@email.com"
        className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-clay-400"
      />
      <button type="submit" disabled={state === "sending"} className="btn-primary w-full justify-center">
        {state === "sending" ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Joining…
          </>
        ) : (
          <>
            Join the Pro waitlist <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
      {state === "error" && <p className="text-xs text-clay-600">{msg}</p>}
      <p className="text-center text-[11px] text-ink-faint">
        No card needed. Payments aren&apos;t live yet — we&apos;ll gauge interest first.
      </p>
    </form>
  );
}
