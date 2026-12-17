import type { Metadata } from "next";
import { ImageIcon, ArrowUpRight, Rss } from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import Reveal from "@/components/site/Reveal";
import LiveFeed from "@/components/site/LiveFeed";
import { getAllPosts } from "@/lib/posts";

export const metadata: Metadata = {
  title: "AI News — Orbit",
  description: "Orbit's take on AI plus live headlines from across the AI world.",
};

// Rebuild posts list periodically so new markdown posts appear after deploy.
export const revalidate = 1800;

export default function NewsPage() {
  const posts = getAllPosts();

  return (
    <>
      <Nav />
      <main className="pt-16">
        {/* header */}
        <section className="border-b border-line bg-paper-raised">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <Reveal>
              <p className="text-sm font-medium uppercase tracking-wide text-clay-500">AI News</p>
              <h1 className="mt-2 font-serif text-4xl text-ink sm:text-5xl">
                What&apos;s happening in AI
              </h1>
              <p className="mt-3 max-w-xl text-ink-soft">
                Our posts and analysis, plus live headlines from across the AI world. Every link opens
                in a new tab.
              </p>
            </Reveal>
          </div>
        </section>

        {/* From Orbit — your own posts */}
        {posts.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <Reveal className="mb-8 flex items-center gap-2">
              <h2 className="font-serif text-2xl text-ink sm:text-3xl">From Orbit</h2>
              <span className="chip">Editorial</span>
            </Reveal>
            <div className="grid gap-5 md:grid-cols-3">
              {posts.map((p, i) => (
                <Reveal key={p.slug} delay={i * 80}>
                  <a
                    href={`/news/${p.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="card group flex h-full flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-lift"
                  >
                    <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-clay-300 via-clay-400 to-clay-600">
                      {p.cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.cover} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <div className="grid h-full place-items-center text-white/70">
                          <ImageIcon className="h-7 w-7" />
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-black/25 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                        {p.tag}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <p className="text-xs text-ink-faint">
                        {p.date}
                        {p.author ? ` · ${p.author}` : ""}
                      </p>
                      <h3 className="mt-1 font-semibold text-ink group-hover:text-clay-700">{p.title}</h3>
                      <p className="mt-1.5 flex-1 text-sm text-ink-soft">{p.excerpt}</p>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-clay-600">
                        Read post <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </a>
                </Reveal>
              ))}
            </div>
          </section>
        )}

        {/* Live AI headlines */}
        <section className="border-t border-line bg-paper-raised">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <Reveal className="mb-8 flex items-center gap-2">
              <Rss className="h-5 w-5 text-clay-500" />
              <h2 className="font-serif text-2xl text-ink sm:text-3xl">Latest in AI</h2>
              <span className="chip">Live</span>
            </Reveal>
            <LiveFeed />
            <p className="mt-8 text-center text-xs text-ink-faint">
              Live headlines aggregated from public sources and refreshed automatically. Links open the
              original article in a new tab.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
