import Link from "next/link";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import HeroSection from "@/components/site/HeroSection";
import Examples from "@/components/site/Examples";
import MarketingBand from "@/components/site/MarketingBand";
import EffortLevels from "@/components/site/EffortLevels";
import Story from "@/components/site/Story";
import { getAllPosts } from "@/lib/posts";
import { getAINews } from "@/lib/newsfeed";

// Keeps the headlines fresh.
export const revalidate = 1800;

export default async function Landing() {
  const { items } = await getAINews(24);
  const headlines = [...items.filter((i) => i.desk), ...items.filter((i) => !i.desk)].slice(0, 4);
  const posts = getAllPosts().slice(0, headlines.length ? 2 : 3);
  return (
    <>
      <Nav night />
      <main>
        <HeroSection />

        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
          <h2 className="display max-w-2xl text-3xl leading-tight sm:text-4xl">Tell Orbit what kind of help you need</h2>
          <p className="mt-3 max-w-xl text-ink-soft">Four modes, one chat. You can switch in the middle of a conversation.</p>
          <div className="mt-10"><Examples /></div>
        </section>

        <MarketingBand />

        <section className="bg-paper-raised">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
            <h2 className="display max-w-2xl text-3xl leading-tight sm:text-4xl">Choose how hard Orbit thinks</h2>
            <p className="mt-3 max-w-xl text-ink-soft">No AI models to compare. Pick a level and Orbit does the rest.</p>
            <div className="mt-12"><EffortLevels /></div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="display text-3xl leading-tight sm:text-4xl">What&apos;s happening in AI</h2>
            <Link href="/news" className="link text-sm">See all AI news</Link>
          </div>
          <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => <Story key={p.slug} post={p} />)}
            {headlines.length > 0 && (
              <div className="sm:col-span-2 lg:col-span-1">
                <h3 className="text-lg font-semibold leading-snug">Today&apos;s headlines</h3>
                <ul className="mt-2 divide-y divide-line">
                  {headlines.map((h) => (
                    <li key={h.url} className="py-3">
                      <a href={h.url} target="_blank" rel="noopener noreferrer" className="group block">
                        <span className="line-clamp-2 text-sm font-medium leading-snug text-ink group-hover:underline group-hover:underline-offset-4">{h.title}</span>
                        <span className="mt-1 block text-xs text-ink-faint">{h.source}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
