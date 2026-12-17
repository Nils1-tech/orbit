"use client";

import { useEffect, useState } from "react";
import { ExternalLink, ImageIcon, RotateCcw } from "lucide-react";
import type { FeedItem } from "@/lib/newsfeed";

function timeAgo(ms: number): string {
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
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
      <div className="card p-6 text-center text-sm text-ink-soft">
        Couldn&apos;t load live headlines right now.
        <button onClick={load} className="btn-ghost mx-auto mt-2 block px-3 py-1.5 text-clay-600">
          <RotateCcw className="h-4 w-4" /> Try again
        </button>
      </div>
    );
  }

  if (items === null) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="card h-64 animate-pulse overflow-hidden">
            <div className="h-36 w-full bg-paper-sunk" />
            <div className="space-y-2 p-4">
              <div className="h-3 w-20 rounded bg-paper-sunk" />
              <div className="h-4 w-full rounded bg-paper-sunk" />
              <div className="h-4 w-2/3 rounded bg-paper-sunk" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="card p-6 text-center text-sm text-ink-soft">
        No live headlines available at the moment — check back shortly.
      </div>
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((it, i) => (
        <a
          key={it.url + i}
          href={it.url}
          target="_blank"
          rel="noopener noreferrer"
          className="card group flex h-full flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-lift"
        >
          <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-clay-200 via-clay-300 to-sky-300">
            {it.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={it.image}
                alt=""
                className="h-full w-full object-cover transition group-hover:scale-105"
                loading="lazy"
              />
            ) : (
              <div className="grid h-full place-items-center text-white/70">
                <ImageIcon className="h-7 w-7" />
              </div>
            )}
          </div>
          <div className="flex flex-1 flex-col p-4">
            <div className="flex items-center justify-between text-xs text-ink-faint">
              <span className="font-medium text-clay-600">{it.source}</span>
              <span>{timeAgo(it.publishedAt)}</span>
            </div>
            <h3 className="mt-1.5 font-semibold leading-snug text-ink group-hover:text-clay-700">
              {it.title}
            </h3>
            {it.summary && <p className="mt-1.5 line-clamp-2 text-sm text-ink-soft">{it.summary}</p>}
            <span className="mt-auto pt-3 inline-flex items-center gap-1 text-xs font-medium text-clay-600">
              Read source <ExternalLink className="h-3.5 w-3.5" />
            </span>
          </div>
        </a>
      ))}
    </div>
  );
}
