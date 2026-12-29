"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import OrbitArt from "./OrbitArt";
import type { FeedItem } from "@/lib/newsfeed";

function timeAgo(ms: number): string {
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? "1 hour ago" : `${h} hours ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

export default function LiveFeed() {
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [error, setError] = useState(false);

  async function load() {
    setError(false);
    setItems(null);
    try {
      const r = await fetch("/api/news");
      const data = await r.json();
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      setError(true);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (error) {
    return (
      <div className="card p-6 text-sm text-ink-soft">
        <p>The headlines didn&apos;t load.</p>
        <button onClick={load} className="btn-outline mt-3"><RotateCcw className="h-4 w-4" /> Try again</button>
      </div>
    );
  }

  if (items === null) {
    return (
      <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading headlines">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="aspect-video rounded-2xl bg-paper-sunk" />
            <div className="mt-4 h-4 w-full rounded bg-paper-sunk" />
            <div className="mt-2 h-4 w-2/3 rounded bg-paper-sunk" />
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return <p className="card p-6 text-sm text-ink-soft">No headlines right now. Look again in a little while.</p>;
  }

  return (
    <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((it, i) => (
        <a key={it.url + i} href={it.url} target="_blank" rel="noopener noreferrer"
          className={`group block ${i === 0 ? "sm:col-span-2 lg:col-span-3 lg:grid lg:grid-cols-[1.5fr_1fr] lg:items-center lg:gap-10" : ""}`}>
          <Picture src={it.image} seed={it.title} />
          <div>
            <h3 className={`mt-4 leading-snug text-ink group-hover:underline group-hover:underline-offset-4 ${i === 0 ? "display text-2xl sm:text-3xl lg:mt-0" : "text-lg font-semibold"}`}>{it.title}</h3>
            {it.summary && <p className={`mt-2 text-sm text-ink-soft ${i === 0 ? "line-clamp-4" : "line-clamp-2"}`}>{it.summary}</p>}
            <p className="mt-2.5 flex justify-between gap-3 text-xs text-ink-faint"><span className="font-medium text-ink-soft">{it.source}</span><span>{timeAgo(it.publishedAt)}</span></p>
          </div>
        </a>
      ))}
    </div>
  );
}

/** The story's own picture, or Orbit's drawing when it has none or won't load. */
function Picture({ src, seed }: { src?: string | null; seed: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="aspect-video overflow-hidden rounded-2xl bg-paper-sunk">
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        <OrbitArt seed={seed} className="h-full w-full" />
      )}
    </div>
  );
}
