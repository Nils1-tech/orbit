import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ImageIcon } from "lucide-react";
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
  if (!post) return { title: "Post not found — Orbit" };
  return { title: `${post.title} — Orbit News`, description: post.excerpt };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  return (
    <>
      <Nav />
      <main className="pt-16">
        <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
          <Link href="/news" className="btn-ghost -ml-2 mb-6 text-sm">
            <ArrowLeft className="h-4 w-4" /> All news
          </Link>

          <span className="chip">{post.tag}</span>
          <h1 className="mt-3 font-serif text-3xl leading-tight text-ink sm:text-4xl">{post.title}</h1>
          <p className="mt-3 text-sm text-ink-faint">
            {post.date}
            {post.author ? ` · ${post.author}` : ""}
          </p>

          <div className="relative mt-7 h-56 w-full overflow-hidden rounded-2xl bg-gradient-to-br from-clay-300 via-clay-400 to-clay-600 sm:h-72">
            {post.cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={post.cover} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full place-items-center text-white/60">
                <ImageIcon className="h-9 w-9" />
              </div>
            )}
          </div>

          <div
            className="article-body mt-8"
            dangerouslySetInnerHTML={{ __html: post.html }}
          />
        </article>
      </main>
      <Footer />
    </>
  );
}
