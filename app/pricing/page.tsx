import type { Metadata } from "next";
import Link from "next/link";
import { Check, ArrowRight, Sparkles } from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import { OrbitMark } from "@/components/Logo";
import { METERED, PLAN_LIST } from "@/lib/plans";
import ProWaitlist from "./ProWaitlist";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Start free with Orbit: all free models, guided modes, and the token-saver that keeps you cheap. A Pro plan is planned.",
};

function price(symbol: string, amount: number, period: string) {
  if (amount === 0) return <span className="font-serif text-4xl text-ink">Free</span>;
  return (
    <span className="flex items-baseline gap-1">
      <span className="font-serif text-4xl text-ink">
        {symbol}
        {amount.toLocaleString()}
      </span>
      <span className="text-sm text-ink-faint">{period}</span>
    </span>
  );
}

export default function PricingPage() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-28 sm:px-6">
        {/* Hero */}
        <div className="text-center">
          <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-line bg-paper-raised shadow-soft">
            <OrbitMark className="h-9 w-9" />
          </div>
          <h1 className="font-serif text-4xl text-ink sm:text-5xl">Simple pricing</h1>
          <p className="mx-auto mt-4 max-w-xl text-ink-soft">
            {METERED
              ? "Orbit is free to use, every day. Upgrade only when you want more messages. No card needed to start."
              : "Orbit is free for everyone right now, with every effort level open and no daily message limit. The plans below are what we have in mind for later."}
          </p>
        </div>

        {/* Plan cards */}
        <div className="mx-auto mt-12 grid max-w-3xl gap-5 sm:grid-cols-2">
          {PLAN_LIST.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col rounded-2xl border bg-paper-raised p-6 shadow-soft ${
                plan.highlight ? "border-clay-400 ring-1 ring-clay-300" : "border-line"
              }`}
            >
              {plan.highlight && (
                <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-clay-500 px-3 py-1 text-[11px] font-semibold text-white">
                  <Sparkles className="h-3 w-3" /> Most capable
                </span>
              )}
              <h2 className="font-serif text-2xl text-ink">{plan.name}</h2>
              <div className="mt-2">{price(plan.currency, plan.price, plan.period)}</div>
              <p className="mt-2 text-sm text-ink-soft">{plan.tagline}</p>

              <p className="mt-4 text-sm font-medium text-ink">
                {!METERED && "Planned: "}
                {plan.dailyMessages.toLocaleString()} messages / day
              </p>

              <ul className="mt-3 flex-1 space-y-2">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-ink-soft">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-500" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              {plan.id === "free" ? (
                <Link href="/chat" className="btn-primary mt-5 w-full justify-center">
                  {plan.cta} <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <ProWaitlist />
              )}
            </div>
          ))}
        </div>

        {/* Honesty strip */}
        <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-line bg-paper-sunk/60 p-5 text-sm text-ink-soft">
          <p className="font-medium text-ink">How limits &amp; models work</p>
          <p className="mt-1.5">
            {METERED
              ? "Your daily messages reset at midnight UTC. Greetings don't count — Orbit answers those instantly without using a model."
              : "Daily message limits are off for now. Orbit still limits how quickly you can send messages and how long a message or conversation can be."}{" "}
            Payments aren&apos;t live yet, so Pro is a waitlist and its features may change.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
