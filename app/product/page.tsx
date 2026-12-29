import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import EffortLevels from "@/components/site/EffortLevels";
import { PRODUCTS } from "@/lib/site";

export const metadata: Metadata = {
  title: "What Orbit does",
  description: "Chat, live web research, marketing for your business and pictures, free. Four modes and one dial for how hard Orbit thinks.",
};

const MODES = [
  { id: "everyday", name: "Everyday", items: ["Write and fix messages, emails and posts", "Shorten what you paste", "Turn a goal into steps"] },
  { id: "research", name: "Research", items: ["Look things up on today's web", "Numbered sources you can open", "Follow-up questions on the same topic"] },
  { id: "study", name: "Study", items: ["Hard topics in simple words", "Flashcards and quizzes", "A revision plan for your exam"] },
  { id: "code", name: "Code", items: ["Write and explain code", "Find and fix bugs", "Code you can copy in one tap"] },
];

const PRIVACY = [
  { name: "Signed out", text: "Nothing is saved. Close the tab and the chat is gone." },
  { name: "Signed in", text: "Your chats stay with your account until you delete them." },
  { name: "Who sees a question", text: "Only the AI services that answer it, and a web search service when Orbit looks something up." },
];

export default function ProductPage() {
  return (
    <>
      <Nav />
      <main className="pt-16">
        <section className="mx-auto max-w-6xl px-4 pb-6 pt-16 sm:px-6 lg:pt-24">
          <h1 className="display max-w-3xl text-4xl leading-[1.06] sm:text-6xl">Everything Orbit can do for you</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">All of it is free, and you can start without signing in.</p>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <ul className="overflow-hidden rounded-3xl bg-paper-raised">
            {PRODUCTS.map((p) => (
              <li key={p.slug} className="grid gap-x-10 gap-y-3 border-b border-line p-6 last:border-0 sm:p-8 md:grid-cols-[15rem_1fr_12rem] md:items-center">
                <h2 className="display text-2xl leading-tight">{p.name}</h2>
                <p className="max-w-xl text-ink-soft">{p.blurb}</p>
                {p.live ? <Link href={p.href} className="btn-outline w-fit md:justify-self-end">{p.action}</Link> : <span className="text-sm text-ink-faint md:justify-self-end">Coming later</span>}
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="display text-3xl leading-tight sm:text-4xl">Four modes, one window</h2>
          <p className="mt-3 max-w-xl text-ink-soft">Each mode sets Orbit up for a kind of work. Switch whenever you like.</p>
          <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {MODES.map((m) => (
              <div key={m.id} className="border-t-2 border-ink pt-4">
                <h3 className="text-lg font-semibold">{m.name}</h3>
                <ul className="mt-3 space-y-2 text-sm text-ink-soft">{m.items.map((x) => <li key={x}>{x}</li>)}</ul>
                <Link href={`/chat#${m.id}`} className="link mt-4 inline-block text-sm">Try {m.name}</Link>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14 bg-paper-raised">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <h2 className="display text-3xl leading-tight sm:text-4xl">Choose how hard Orbit thinks</h2>
            <p className="mt-3 max-w-xl text-ink-soft">Pick a level for each chat. Orbit finds the best AI it has for that level.</p>
            <div className="mt-12"><EffortLevels /></div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="display text-3xl leading-tight sm:text-4xl">What happens to your chats</h2>
          <dl className="mt-8 grid gap-8 md:grid-cols-3">
            {PRIVACY.map((p) => <div key={p.name}><dt className="text-lg font-semibold">{p.name}</dt><dd className="mt-1.5 text-ink-soft">{p.text}</dd></div>)}
          </dl>
          <Link href="/privacy" className="link mt-8 inline-block text-sm">Read the privacy page</Link>
        </section>
      </main>
      <Footer />
    </>
  );
}
