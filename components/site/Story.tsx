import OrbitArt from "./OrbitArt";
import type { Post } from "@/lib/posts";

/** "2026-12-17" as "17 December 2026"; anything else is shown as written. */
export const longDate = (d: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : d;

/** One of Orbit's own posts: its picture, title and first line. Opens in a new tab. */
export default function Story({ post }: { post: Post }) {
  return (
    <a href={`/news/${post.slug}`} target="_blank" rel="noopener noreferrer" className="group block">
      <div className="aspect-video overflow-hidden rounded-2xl bg-paper-sunk">
        {post.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.cover} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <OrbitArt seed={post.slug} className="h-full w-full" />
        )}
      </div>
      <h3 className="mt-4 text-lg font-semibold leading-snug text-ink group-hover:underline group-hover:underline-offset-4">{post.title}</h3>
      <p className="mt-1.5 text-sm text-ink-soft">{post.excerpt}</p>
      <p className="mt-2 text-xs text-ink-faint">{longDate(post.date)}</p>
    </a>
  );
}
