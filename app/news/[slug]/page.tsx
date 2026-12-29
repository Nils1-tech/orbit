import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import OrbitArt from "@/components/site/OrbitArt";
import { longDate } from "@/components/site/Story";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import { getPost, getPostSlugs } from "@/lib/posts";

export function generateStaticParams() {
  return getPostSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return { title: "Post not found" };
  return { title: post.title, description: post.excerpt };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-28 sm:px-6 lg:pt-32">
        <article>
          <Link href="/news" className="link text-sm">All AI news</Link>
          <h1 className="display mt-6 text-4xl leading-[1.08] sm:text-5xl">{post.title}</h1>
          <p className="mt-4 text-sm text-ink-soft">{post.author ? `${post.author}, ` : ""}{longDate(post.date)}</p>

          <div className="mt-8 aspect-video overflow-hidden rounded-3xl bg-paper-sunk">
            {post.cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={post.cover} alt="" className="h-full w-full object-cover" />
            ) : (
              <OrbitArt seed={post.slug} className="h-full w-full" />
            )}
          </div>

          <div className="article-body mt-10" dangerouslySetInnerHTML={{ __html: post.html }} />
        </article>
      </main>
      <Footer />
    </>
  );
}
