import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { marked } from "marked";

/* "Your posts" — the AI-news articles you publish yourself.
   Each post is a markdown file in content/news/*.md with frontmatter:

     ---
     title: "Your headline"
     date: "2026-12-17"
     tag: "Analysis"
     excerpt: "One-line summary for the card."
     cover: "https://..."        # optional image URL
     author: "Nilesh"            # optional
     ---
     Markdown body...

   Publishing = add a file here and redeploy. (A Supabase-backed admin can
   replace this later for in-browser publishing — see BUILD_PLAN.md.) */

export type Post = {
  slug: string;
  title: string;
  date: string;
  tag: string;
  excerpt: string;
  cover?: string;
  author?: string;
  html: string;
  publishedAt: number;
};

const DIR = path.join(process.cwd(), "content", "news");

export function getAllPosts(): Post[] {
  let files: string[] = [];
  try {
    files = fs.readdirSync(DIR).filter((f) => f.endsWith(".md"));
  } catch {
    return [];
  }
  const posts = files.map((file) => {
    const raw = fs.readFileSync(path.join(DIR, file), "utf8");
    const { data, content } = matter(raw);
    const slug = file.replace(/\.md$/, "");
    const dateStr = String(data.date || "");
    const publishedAt = dateStr ? Date.parse(dateStr) : 0;
    return {
      slug,
      title: String(data.title || slug),
      date: dateStr,
      tag: String(data.tag || "Post"),
      excerpt: String(data.excerpt || ""),
      cover: data.cover ? String(data.cover) : undefined,
      author: data.author ? String(data.author) : undefined,
      html: marked.parse(content, { async: false }) as string,
      publishedAt: isNaN(publishedAt) ? 0 : publishedAt,
    };
  });
  posts.sort((a, b) => b.publishedAt - a.publishedAt);
  return posts;
}

export function getPost(slug: string): Post | null {
  return getAllPosts().find((p) => p.slug === slug) ?? null;
}

export function getPostSlugs(): string[] {
  return getAllPosts().map((p) => p.slug);
}
