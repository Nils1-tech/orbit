"use client";

import { useEffect, useRef, useState } from "react";
import {
  Image as ImageIcon,
  Download,
  RefreshCw,
  Sparkles,
  Loader2,
  ExternalLink,
  Trash2,
} from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import { uid } from "@/lib/store";

/* Orbit Images — free text-to-image.
   Uses a free, open image model (no key, no server cost): the browser loads the
   generated image directly. Honest note below: results vary and images may be
   public. A paid/BYOK higher-quality path can be added later behind a key. */

type Shot = { id: string; prompt: string; url: string; w: number; h: number };

const SIZES: Record<string, { label: string; dims: [number, number] }> = {
  square: { label: "Square", dims: [1024, 1024] },
  portrait: { label: "Portrait", dims: [896, 1152] },
  wide: { label: "Wide", dims: [1152, 896] },
};

const STYLES = [
  "photorealistic",
  "digital art",
  "3D render",
  "anime",
  "watercolor",
  "minimal vector",
  "cinematic lighting",
];

const EXAMPLES = [
  "A cozy reading nook by a rainy window, warm lamp light",
  "A friendly robot mascot for an AI app, flat vector logo",
  "Futuristic city skyline at sunset, cinematic",
  "A cute cat astronaut floating in space, 3D render",
];

const STORE_KEY = "orbit.images.v1";

function buildUrl(prompt: string, w: number, h: number, seed: number): string {
  const p = encodeURIComponent(prompt.trim());
  return (
    `https://image.pollinations.ai/prompt/${p}` +
    `?width=${w}&height=${h}&seed=${seed}&model=flux&nologo=true&enhance=true`
  );
}

export default function ImageStudio() {
  const [prompt, setPrompt] = useState("");
  const [size, setSize] = useState<keyof typeof SIZES>("square");
  const [current, setCurrent] = useState<Shot | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);

  // Restore recent images (this device only).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const arr = JSON.parse(raw) as Shot[];
        if (Array.isArray(arr)) {
          setShots(arr);
          if (arr[0]) setCurrent(arr[0]);
        }
      }
    } catch {
      /* ignore */
    }
  }, []);

  function persist(arr: Shot[]) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(arr.slice(0, 24)));
    } catch {
      /* ignore quota */
    }
  }

  function run(text: string) {
    const t = text.trim();
    if (!t || loading) return;
    const [w, h] = SIZES[size].dims;
    const seed = Math.floor(Math.random() * 1_000_000_000);
    const shot: Shot = { id: uid(), prompt: t, url: buildUrl(t, w, h, seed), w, h };
    setCurrent(shot);
    setError(false);
    setLoading(true);
    setShots((prev) => {
      const next = [shot, ...prev].slice(0, 24);
      persist(next);
      return next;
    });
  }

  function regenerate() {
    if (current) run(current.prompt);
  }

  function clearAll() {
    setShots([]);
    setCurrent(null);
    persist([]);
  }

  async function download(shot: Shot) {
    try {
      const r = await fetch(shot.url);
      const b = await r.blob();
      const href = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = href;
      a.download = `orbit-${shot.id}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    } catch {
      window.open(shot.url, "_blank", "noopener");
    }
  }

  const [aw, ah] = SIZES[size].dims;

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="mx-auto max-w-5xl px-4 pb-20 pt-24 sm:px-6">
        <div className="mb-6 flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-paper-raised">
            <ImageIcon className="h-5 w-5 text-clay-500" />
          </span>
          <div>
            <h1 className="font-serif text-2xl text-ink">Orbit Images</h1>
            <p className="text-sm text-ink-soft">Describe anything — Orbit creates an image. Free.</p>
          </div>
        </div>

        {/* Prompt + controls */}
        <div className="rounded-2xl border border-line bg-paper-raised p-3 shadow-soft">
          <textarea
            ref={taRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                run(prompt);
              }
            }}
            rows={3}
            placeholder="A watercolour fox reading a book under a tree…"
            className="w-full resize-none bg-transparent px-2 py-1.5 text-sm text-ink outline-none placeholder:text-ink-faint"
          />

          {/* style quick-adds */}
          <div className="mt-1 flex flex-wrap gap-1.5 px-1">
            {STYLES.map((s) => (
              <button
                key={s}
                onClick={() => setPrompt((p) => (p.trim() ? `${p.trim()}, ${s}` : s))}
                className="chip border-line bg-paper text-ink-soft hover:text-ink"
              >
                + {s}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <div className="flex items-center gap-1 rounded-lg border border-line bg-paper p-0.5">
              {Object.entries(SIZES).map(([k, v]) => (
                <button
                  key={k}
                  onClick={() => setSize(k as keyof typeof SIZES)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    size === k ? "bg-clay-500 text-white" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => run(prompt)}
              disabled={!prompt.trim() || loading}
              className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Creating…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Generate
                </>
              )}
            </button>
          </div>
        </div>

        {/* Example prompts (empty state) */}
        {!current && (
          <div className="mt-4 flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                onClick={() => {
                  setPrompt(ex);
                  run(ex);
                }}
                className="rounded-xl border border-line bg-paper-raised px-3 py-2 text-left text-xs text-ink-soft shadow-soft hover:text-ink"
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        {/* Current image */}
        {current && (
          <div className="mt-5">
            <div
              className="relative mx-auto overflow-hidden rounded-2xl border border-line bg-paper-sunk shadow-soft"
              style={{ maxWidth: 560, aspectRatio: `${aw} / ${ah}` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={current.url}
                src={current.url}
                alt={current.prompt}
                onLoad={() => setLoading(false)}
                onError={() => {
                  setLoading(false);
                  setError(true);
                }}
                className={`h-full w-full object-cover transition-opacity duration-300 ${
                  loading ? "opacity-0" : "opacity-100"
                }`}
              />
              {loading && (
                <div className="absolute inset-0 grid place-items-center text-ink-soft">
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span className="text-xs">Creating your image…</span>
                  </div>
                </div>
              )}
              {error && !loading && (
                <div className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-clay-700">
                  Couldn&apos;t create that image. Try again, or tweak the prompt.
                </div>
              )}
            </div>

            {!error && (
              <div className="mx-auto mt-3 flex max-w-[560px] flex-wrap items-center justify-center gap-2">
                <button onClick={regenerate} disabled={loading} className="btn-outline text-sm disabled:opacity-50">
                  <RefreshCw className="h-4 w-4" /> Regenerate
                </button>
                <button onClick={() => download(current)} disabled={loading} className="btn-outline text-sm disabled:opacity-50">
                  <Download className="h-4 w-4" /> Download
                </button>
                <a href={current.url} target="_blank" rel="noopener noreferrer" className="btn-ghost text-sm text-ink-soft">
                  <ExternalLink className="h-4 w-4" /> Open full size
                </a>
              </div>
            )}
            <p className="mx-auto mt-2 max-w-[560px] text-center text-xs text-ink-faint">{current.prompt}</p>
          </div>
        )}

        {/* Recent gallery */}
        {shots.length > 1 && (
          <div className="mt-10">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Recent</h2>
              <button onClick={clearAll} className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-clay-600">
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
              {shots.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setCurrent(s);
                    setError(false);
                    setLoading(false);
                  }}
                  className="group aspect-square overflow-hidden rounded-xl border border-line bg-paper-sunk"
                  title={s.prompt}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.url} alt={s.prompt} loading="lazy" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-10 rounded-xl border border-line bg-paper-raised px-4 py-3 text-xs leading-relaxed text-ink-faint">
          Images are made by a free, open image model, so results vary — try rephrasing or regenerating for a
          different take. Generated images may be publicly accessible by their link, so avoid private or sensitive
          details in prompts. Your recent images are saved only on this device.
        </p>
      </main>
      <Footer />
    </div>
  );
}
