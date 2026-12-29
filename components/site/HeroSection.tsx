"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { getMode } from "@/lib/modes";
import { handOver } from "@/lib/handoff";
import type { ModeId } from "@/lib/types";

// WebGL runs only in the browser.
const Hero3D = dynamic(() => import("./Hero3D"), { ssr: false });

const TRY: { mode: ModeId; text: string }[] = (["study", "research", "code"] as const).map((mode) => ({ mode, text: getMode(mode).starters[0] }));

export default function HeroSection() {
  const router = useRouter();
  const field = useRef<HTMLInputElement>(null);

  function ask(text: string, mode?: ModeId) {
    if (text.trim()) handOver({ text: text.trim(), mode });
    router.push("/chat");
  }

  return (
    <section className="on-night relative isolate overflow-hidden bg-night text-white">
      <div className="absolute inset-0 -z-10"><Hero3D /></div>
      <div className="pointer-events-none mx-auto flex max-w-6xl flex-col justify-center px-4 pb-[19rem] pt-28 sm:px-6 min-[900px]:min-h-[min(100svh,56rem)] min-[900px]:pb-16">
        <div className="pointer-events-auto max-w-[34rem] animate-rise">
          <h1 className="display text-[2.7rem] leading-[1.04] sm:text-6xl sm:leading-[1.02]">Free AI for study, work and business</h1>
          <p className="mt-5 max-w-[30rem] text-lg leading-relaxed text-night-text">
            Ask a question, research today&apos;s web, write code, make pictures, or plan the marketing for your business.
          </p>

          {/* A fast typist can be here before the page's code is. The field keeps its own text, and method="dialog"
              makes an early Ask do nothing instead of opening an empty chat. */}
          <form method="dialog" onSubmit={(e) => { e.preventDefault(); ask(field.current?.value ?? ""); }} className="mt-8 flex items-center gap-2 rounded-2xl bg-white p-2 focus-within:ring-4 focus-within:ring-sun-500/40">
            <input ref={field} maxLength={2000} aria-label="Your question" placeholder="Ask Orbit anything"
              className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base text-ink placeholder:text-ink-faint focus:outline-none" />
            <button type="submit" className="btn-primary px-6 py-3 text-base">Ask</button>
          </form>

          <ul className="mt-4 space-y-1 text-sm">
            {TRY.map((t) => (
              <li key={t.text}>
                <button type="button" onClick={() => ask(t.text, t.mode)} className="rounded-lg px-5 py-1 text-left text-night-text transition-colors hover:bg-night-soft hover:text-white">
                  {t.text}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-5 px-5 text-sm text-night-text">No sign-in needed. Chats are saved only if you sign in.</p>
        </div>
      </div>
    </section>
  );
}
