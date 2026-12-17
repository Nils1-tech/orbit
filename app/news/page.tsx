import type { Metadata } from "next";
import { ImageIcon } from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import Reveal from "@/components/site/Reveal";
import { NEWS } from "@/lib/site";

export const metadata: Metadata = {
  title: "News — Orbit",
  description: "Announcements, features, and what's next for Orbit.",
};

export default function NewsPage() {
  const [lead, ...rest] = NEWS;
  return (
    <>
      <Nav />
      <main className="pt-16">
        {/* header */}
        <section className="border-b border-line bg-paper-raised">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <Reveal>
              <p className="text-sm font-medium uppercase tracking-wide text-clay-500">Newsroom</p>
              <h1 className="mt-2 font-serif text-4xl text-ink sm:text-5xl">Orbit news</h1>
              <p className="mt-3 max-w-xl text-ink-soft">
                Announcements, new features, and a look at what&apos;s coming next.
              </p>
            </Reveal>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          {/* featured */}
          <Reveal>
            <article className="card grid overflow-hidden md:grid-cols-2">
              <div className={`relative min-h-[220px] bg-gradient-to-br ${lead.gradient}`}>
                <ImagePlaceholder />
                <span className="absolute left-4 top-4 rounded-full bg-black/25 px-3 py-1 text-xs font-medium text-white backdrop-blur">
                  {lead.tag}
                </span>
              </div>
              <div className="flex flex-col justify-center p-7">
                <p className="text-xs text-ink-faint">{lead.date}</p>
                <h2 className="mt-1 font-serif text-2xl text-ink sm:text-3xl">{lead.title}</h2>
                <p className="mt-3 text-ink-soft">{lead.excerpt}</p>
              </div>
            </article>
          </Reveal>

          {/* grid */}
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((n, i) => (
              <Reveal key={n.id} delay={i * 70}>
                <article className="card h-full overflow-hidden transition hover:-translate-y-1 hover:shadow-lift">
                  <div className={`relative h-44 w-full bg-gradient-to-br ${n.gradient}`}>
                    <ImagePlaceholder />
                    <span className="absolute left-3 top-3 rounded-full bg-black/25 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                      {n.tag}
                    </span>
                  </div>
                  <div className="p-5">
                    <p className="text-xs text-ink-faint">{n.date}</p>
                    <h3 className="mt-1 font-semibold text-ink">{n.title}</h3>
                    <p className="mt-1.5 text-sm text-ink-soft">{n.excerpt}</p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>

          <p className="mt-10 text-center text-xs text-ink-faint">
            Images are placeholders for now — ready to swap in real cover art per story.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}

function ImagePlaceholder() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="flex flex-col items-center gap-1 text-white/70">
        <ImageIcon className="h-7 w-7" />
        <span className="text-[11px] font-medium">Image</span>
      </div>
    </div>
  );
}
