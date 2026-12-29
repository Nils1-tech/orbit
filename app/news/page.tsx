import type { Metadata } from "next";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import LiveFeed from "@/components/site/LiveFeed";
import Story from "@/components/site/Story";
import { getAllPosts } from "@/lib/posts";

export const metadata: Metadata = {
  title: "AI news",
  description: "Today's AI headlines from around the web, and Orbit's own posts.",
};

// Rebuild the posts list periodically so new markdown posts appear after deploy.
export const revalidate = 1800;

export default function NewsPage() {
  const posts = getAllPosts();
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-32 sm:px-6 lg:pt-40">
        <h1 className="display text-4xl leading-[1.06] sm:text-6xl">What&apos;s happening in AI</h1>
        <p className="mt-4 text-lg text-ink-soft">Stories open in a new tab.</p>

        <section className="mt-14">
          <h2 className="display text-2xl sm:text-3xl">Today&apos;s headlines</h2>
          <p className="mt-1.5 text-sm text-ink-soft">Gathered from AI news sites and refreshed through the day.</p>
          <div className="mt-7"><LiveFeed /></div>
        </section>

        {posts.length > 0 && (
          <section className="mt-20 border-t border-line pt-12">
            <h2 className="display text-2xl sm:text-3xl">From Orbit</h2>
            <div className="mt-7 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((p) => <Story key={p.slug} post={p} />)}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
