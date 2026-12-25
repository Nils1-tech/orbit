import Link from "next/link";
import {
  PencilLine,
  Search,
  GraduationCap,
  Sparkles,
  ShieldCheck,
  Gauge,
  ArrowRight,
  Check,
} from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import HeroSection from "@/components/site/HeroSection";
import Reveal from "@/components/site/Reveal";
import { PRODUCTS } from "@/lib/site";
import { getAllPosts } from "@/lib/posts";
import { ImageIcon } from "lucide-react";

const MODES = [
  {
    icon: PencilLine,
    name: "Everyday",
    color: "text-clay-500",
    ring: "bg-clay-50",
    desc: "Draft and polish writing, summarize what you paste, brainstorm, and turn goals into clear steps.",
  },
  {
    icon: Search,
    name: "Research",
    color: "text-sky-500",
    ring: "bg-sky-100",
    desc: "Ask real questions and get structured answers, with clickable web sources when search is available.",
  },
  {
    icon: GraduationCap,
    name: "Study",
    color: "text-sage-500",
    ring: "bg-sage-100",
    desc: "Understand hard ideas simply, make flashcards or a quick quiz, and plan your revision.",
  },
];

const FEATURES = [
  {
    icon: Sparkles,
    title: "Many models, one simple dial",
    desc: "Choose Quick, Balanced, Smart, or Max. Orbit routes to an available provider — no tokens or setup to think about.",
  },
  {
    icon: ShieldCheck,
    title: "Clear about your data",
    desc: "Signed-out chats aren't saved, and you can delete saved ones anytime. Prompts go to third-party AI providers to get you an answer.",
  },
  {
    icon: Gauge,
    title: "Honest and bounded",
    desc: "Mocked or unavailable features are labeled — never fake answers or invented sources. Costs stay controlled.",
  },
];

export default function Landing() {
  const posts = getAllPosts().slice(0, 3);
  return (
    <>
      <Nav />
      <main>
        <HeroSection />

        {/* Modes */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-medium uppercase tracking-wide text-clay-500">Guided modes</p>
            <h2 className="mt-2 font-serif text-3xl text-ink sm:text-4xl">
              Pick a mode. Orbit does the rest.
            </h2>
            <p className="mt-3 text-ink-soft">
              Each mode gently tunes Orbit for the job — you can still ask anything, anytime.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {MODES.map((m, i) => (
              <Reveal key={m.name} delay={i * 90}>
                <div className="card h-full p-6 transition hover:-translate-y-1 hover:shadow-lift">
                  <div className={`grid h-11 w-11 place-items-center rounded-xl ${m.ring}`}>
                    <m.icon className={`h-5 w-5 ${m.color}`} />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-ink">{m.name}</h3>
                  <p className="mt-1.5 text-sm text-ink-soft">{m.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Features band */}
        <section className="border-y border-line bg-paper-raised">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="grid gap-5 md:grid-cols-3">
              {FEATURES.map((f, i) => (
                <Reveal key={f.title} delay={i * 90}>
                  <div className="h-full">
                    <div className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-paper">
                      <f.icon className="h-5 w-5 text-clay-500" />
                    </div>
                    <h3 className="mt-4 text-lg font-semibold text-ink">{f.title}</h3>
                    <p className="mt-1.5 text-sm text-ink-soft">{f.desc}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Products */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <Reveal className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium uppercase tracking-wide text-clay-500">Products</p>
              <h2 className="mt-2 font-serif text-3xl text-ink sm:text-4xl">The Orbit family</h2>
            </div>
            <Link href="/product" className="btn-outline hidden sm:inline-flex">
              See details <ArrowRight className="h-4 w-4" />
            </Link>
          </Reveal>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PRODUCTS.map((p, i) => (
              <Reveal key={p.slug} delay={i * 90}>
                <div className="card flex h-full flex-col p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-3xl">{p.emoji}</span>
                    <span
                      className={`chip ${
                        p.status === "Live"
                          ? "border-sage-300/40 bg-sage-100 text-sage-700"
                          : "text-ink-faint"
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-ink">{p.name}</h3>
                  <p className="text-sm font-medium text-clay-600">{p.tagline}</p>
                  <p className="mt-2 flex-1 text-sm text-ink-soft">{p.blurb}</p>
                  {p.status === "Live" ? (
                    <Link href="/chat" className="btn-primary mt-4">
                      Open <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <span className="btn-outline pointer-events-none mt-4 opacity-60">Coming soon</span>
                  )}
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* News preview */}
        <section className="border-t border-line bg-paper-raised">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <Reveal className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-medium uppercase tracking-wide text-clay-500">News</p>
                <h2 className="mt-2 font-serif text-3xl text-ink sm:text-4xl">Latest from Orbit</h2>
              </div>
              <Link href="/news" className="btn-outline hidden sm:inline-flex">
                All news <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {posts.map((n, i) => (
                <Reveal key={n.slug} delay={i * 90}>
                  <a
                    href={`/news/${n.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="card group block h-full overflow-hidden transition hover:-translate-y-1 hover:shadow-lift"
                  >
                    <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-clay-300 via-clay-400 to-clay-600">
                      {n.cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={n.cover} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <div className="grid h-full place-items-center text-white/70">
                          <ImageIcon className="h-7 w-7" />
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-black/20 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                        {n.tag}
                      </span>
                    </div>
                    <div className="p-5">
                      <p className="text-xs text-ink-faint">{n.date}</p>
                      <h3 className="mt-1 font-semibold text-ink group-hover:text-clay-700">{n.title}</h3>
                      <p className="mt-1.5 text-sm text-ink-soft">{n.excerpt}</p>
                    </div>
                  </a>
                </Reveal>
              ))}
            </div>
            <div className="mt-8 text-center sm:hidden">
              <Link href="/news" className="btn-outline">All news <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="relative overflow-hidden bg-[#1c1510]">
          <div
            className="absolute inset-0 opacity-90"
            style={{
              background:
                "radial-gradient(700px 400px at 50% 0%, rgba(214,116,74,0.35), transparent 60%)",
            }}
          />
          <div className="relative mx-auto max-w-3xl px-4 py-24 text-center sm:px-6">
            <Reveal>
              <h2 className="font-serif text-4xl text-[#fdf6ef] sm:text-5xl">
                Start thinking with Orbit
              </h2>
              <p className="mx-auto mt-4 max-w-md text-[#e7dccf]/80">
                Free to start. Open the workspace and ask your first question.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href="/chat" className="btn bg-clay-500 px-6 py-3 text-base text-white shadow-lift hover:bg-clay-400">
                  Open Orbit <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/product" className="btn border border-white/20 bg-white/5 px-6 py-3 text-base text-[#fdf6ef] hover:bg-white/10">
                  Explore the product
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-[#e7dccf]/60">
                <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-sage-300" /> Free to start</span>
                <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-sage-300" /> Multiple models</span>
                <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-sage-300" /> Signed-out chats aren&apos;t saved</span>
              </div>
            </Reveal>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
