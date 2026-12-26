import type { Metadata } from "next";
import Link from "next/link";
import {
  PencilLine,
  Search,
  GraduationCap,
  ArrowRight,
  Check,
  MessagesSquare,
  History,
  ShieldCheck,
  Zap,
  Gauge,
  Brain,
  Rocket,
  Code2,
} from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import Reveal from "@/components/site/Reveal";
import { EFFORT_TIERS, type EffortId } from "@/lib/models";
import { PRODUCTS } from "@/lib/site";

export const metadata: Metadata = {
  title: "Product",
  description:
    "Orbit Bot: a friendly AI workspace with guided modes, a simple effort dial that picks the right model for you, saved history, and privacy by design.",
};

const EFFORT_ICON: Record<EffortId, typeof Zap> = {
  quick: Zap,
  balanced: Gauge,
  smart: Brain,
  max: Rocket,
};

const MODE_CARDS = [
  { icon: PencilLine, name: "Everyday", color: "text-clay-500", ring: "bg-clay-50", pts: ["Draft & revise writing", "Summarize what you paste", "Brainstorm & plan"] },
  { icon: Search, name: "Research", color: "text-sky-500", ring: "bg-sky-100", pts: ["Structured answers", "Grounded follow-ups", "Real, clickable sources"] },
  { icon: GraduationCap, name: "Study", color: "text-sage-500", ring: "bg-sage-100", pts: ["Explain simply", "Flashcards & quizzes", "Revision plans"] },
  { icon: Code2, name: "Code", color: "text-ink", ring: "bg-paper-sunk", pts: ["Write & explain code", "Find & fix bugs", "Copy-ready code blocks"] },
];

const CAPS = [
  { icon: MessagesSquare, title: "Guided modes", desc: "Everyday, Research, Study, and Code — each tuned for the task, all in one chat." },
  { icon: Gauge, title: "Effort dial", desc: "Pick Quick, Balanced, Smart or Max — Orbit auto-selects the best model for the job. No model names to learn." },
  { icon: History, title: "Saved history", desc: "Sign in and your chats are kept, so you can pick up where you left off and delete anytime." },
  { icon: ShieldCheck, title: "Private by design", desc: "No sign-in needed, and signed-out chats aren't saved. Prompts go only to the AI services that answer them." },
];

export default function ProductPage() {
  return (
    <>
      <Nav />
      <main className="pt-16">
        {/* hero */}
        <section className="relative overflow-hidden border-b border-line bg-paper-raised">
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{ background: "radial-gradient(700px 400px at 80% 0%, rgba(214,116,74,0.14), transparent 60%)" }}
          />
          <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <Reveal className="max-w-2xl">
              <span className="chip border-sage-300/40 bg-sage-100 text-sage-700">🛰️ Orbit Bot · Live</span>
              <h1 className="mt-4 font-serif text-4xl text-ink sm:text-5xl">
                Your multi-model AI workspace
              </h1>
              <p className="mt-4 text-lg text-ink-soft">
                One private window to research, learn, write, and plan — with the right AI model for
                each task, and none of the setup.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link href="/chat" className="btn-primary px-6 py-3 text-base">
                  Open Orbit <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/news" className="btn-outline px-6 py-3 text-base">See what&apos;s new</Link>
              </div>
            </Reveal>
          </div>
        </section>

        {/* capabilities */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CAPS.map((c, i) => (
              <Reveal key={c.title} delay={i * 80}>
                <div className="card h-full p-6">
                  <div className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-paper">
                    <c.icon className="h-5 w-5 text-clay-500" />
                  </div>
                  <h3 className="mt-4 font-semibold text-ink">{c.title}</h3>
                  <p className="mt-1.5 text-sm text-ink-soft">{c.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* modes detail */}
        <section className="border-y border-line bg-paper-raised">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <Reveal className="mx-auto max-w-2xl text-center">
              <h2 className="font-serif text-3xl text-ink sm:text-4xl">Three modes, one window</h2>
              <p className="mt-3 text-ink-soft">Switch anytime — Orbit adapts its guidance to the job.</p>
            </Reveal>
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {MODE_CARDS.map((m, i) => (
                <Reveal key={m.name} delay={i * 90}>
                  <div className="card h-full p-6">
                    <div className={`grid h-11 w-11 place-items-center rounded-xl ${m.ring}`}>
                      <m.icon className={`h-5 w-5 ${m.color}`} />
                    </div>
                    <h3 className="mt-4 text-lg font-semibold text-ink">{m.name}</h3>
                    <ul className="mt-3 space-y-2">
                      {m.pts.map((p) => (
                        <li key={p} className="flex items-center gap-2 text-sm text-ink-soft">
                          <Check className={`h-4 w-4 ${m.color}`} /> {p}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* effort levels */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="font-serif text-3xl text-ink sm:text-4xl">One dial, not a menu of models</h2>
            <p className="mt-3 text-ink-soft">
              Just choose how hard Orbit should think. Behind the scenes Orbit picks the strongest
              available model for that level — and saves your tokens on the easy stuff.
            </p>
          </Reveal>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {EFFORT_TIERS.map((t, i) => {
              const Icon = EFFORT_ICON[t.id];
              return (
                <Reveal key={t.id} delay={i * 90}>
                  <div className="card h-full p-6">
                    <div className="flex items-center gap-2">
                      <div className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-paper">
                        <Icon className="h-5 w-5 text-clay-500" />
                      </div>
                      {t.id === "balanced" && (
                        <span className="chip border-sage-300/40 bg-sage-100 text-sage-700">Default</span>
                      )}
                    </div>
                    <h3 className="mt-3 text-lg font-semibold text-ink">{t.name}</h3>
                    <p className="mt-1.5 text-sm text-ink-soft">{t.blurb}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* family */}
        <section className="border-t border-line bg-paper-raised">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <Reveal className="mx-auto max-w-2xl text-center">
              <h2 className="font-serif text-3xl text-ink sm:text-4xl">The Orbit family</h2>
              <p className="mt-3 text-ink-soft">Chat, research and marketing today, with more on the way.</p>
            </Reveal>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PRODUCTS.map((p, i) => (
                <Reveal key={p.slug} delay={i * 80}>
                  <div className="card flex h-full flex-col p-6">
                    <div className="flex items-center justify-between">
                      <span className="text-3xl">{p.emoji}</span>
                      <span className={`chip ${p.status === "Live" ? "border-sage-300/40 bg-sage-100 text-sage-700" : "text-ink-faint"}`}>
                        {p.status}
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-semibold text-ink">{p.name}</h3>
                    <p className="mt-2 flex-1 text-sm text-ink-soft">{p.blurb}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="relative overflow-hidden bg-[#1c1510]">
          <div className="absolute inset-0 opacity-90" style={{ background: "radial-gradient(700px 400px at 50% 0%, rgba(214,116,74,0.32), transparent 60%)" }} />
          <div className="relative mx-auto max-w-3xl px-4 py-24 text-center sm:px-6">
            <Reveal>
              <h2 className="font-serif text-4xl text-[#fdf6ef] sm:text-5xl">Try Orbit Bot now</h2>
              <p className="mx-auto mt-4 max-w-md text-[#e7dccf]/80">Free to start — open the workspace and ask anything.</p>
              <Link href="/chat" className="btn mt-8 inline-flex bg-clay-500 px-6 py-3 text-base text-white shadow-lift hover:bg-clay-400">
                Open Orbit <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
