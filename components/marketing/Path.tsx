"use client";

/* Orbit doing the legwork: progress while it researches, "is this you?", what buyers say
   online, and the path it recommends with the finding behind every step. */

import { useState } from "react";
import { AlertTriangle, ArrowUpRight, Check, Circle, Loader2 } from "lucide-react";
import { Box, CopyButton } from "@/components/marketing/Results";
import { KINDS, WHEN, nextStep, pathText, talkText, type Finding, type Path, type PathTool, type Said } from "@/lib/marketingPath";

/* ---------- Progress ---------- */

export type Task = { id: string; label: string; state: "wait" | "go" | "done" | "failed"; note: string };

/** What Orbit is doing right now, line by line. */
export function Progress({ tasks }: { tasks: Task[] }) {
  return (
    <div className="on-night rounded-3xl bg-night p-6 text-white">
      <p className="text-lg font-semibold">{tasks.some((t) => t.state === "go" || t.state === "wait") ? "Orbit is working on it" : "What Orbit did"}</p>
      <ul className="mt-5 space-y-4 text-sm" aria-live="polite">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-start gap-3">
            <span className="mt-0.5 shrink-0">
              {t.state === "go" ? <Loader2 className="h-5 w-5 animate-spin text-sun-500" /> : t.state === "done" ? <Check className="h-5 w-5 text-sun-500" />
                : t.state === "failed" ? <AlertTriangle className="h-5 w-5 text-stop-200" /> : <Circle className="h-5 w-5 text-night-line" />}
            </span>
            <span><span className={t.state === "wait" ? "text-night-text" : "font-medium"}>{t.label}</span>{t.note && <span className="block text-xs text-night-text">{t.note}</span>}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Beside the empty form: what pressing the button does. */
export function WhatHappens({ ads }: { ads: boolean }) {
  const looks = [
    ["Your own pages", "What you sell, where, and what you promise."],
    ["Your competitors", ads ? "Their websites, and the ads they run on Google and YouTube." : "Their websites and what they offer."],
    ["What buyers say", "Real comments from forums and review sites, word for word."],
    ["Trends", "Which months interest goes up, and what changed lately."],
  ];
  return (
    <div className="on-night rounded-3xl bg-night p-6 text-white">
      <p className="text-lg font-semibold">What Orbit looks up</p>
      <dl className="mt-4 divide-y divide-night-line text-sm">
        {looks.map(([name, text]) => <div key={name} className="py-3"><dt className="font-medium">{name}</dt><dd className="mt-0.5 text-night-text">{text}</dd></div>)}
      </dl>
      <p className="mt-3 border-t border-night-line pt-4 text-sm"><span className="font-semibold text-sun-500">You get</span> a path: the next steps in order, with the finding behind each one.</p>
    </div>
  );
}

/* ---------- Is this you? ---------- */

export type FoundPage = { title: string; url: string; snippet: string };

/** Names repeat, so Orbit never decides on its own which business is the owner's. */
export function IsThisYou({ name, pages, busy, onUse, onNone }: { name: string; pages: FoundPage[]; busy: boolean; onUse: (pages: FoundPage[]) => void; onNone: () => void }) {
  const [mine, setMine] = useState<string[]>([]);
  return (
    <div className="card mt-5 p-5 text-sm sm:p-6">
      <p className="font-medium text-ink">Which of these pages are about your business?</p>
      <p className="mt-1 text-ink-soft">Other businesses can share the name “{name}”, so tick only your own.</p>
      <ul className="mt-4 divide-y divide-line">
        {pages.map((p) => (
          <li key={p.url} className="py-3">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-beam-500" checked={mine.includes(p.url)} onChange={(e) => setMine(e.target.checked ? [...mine, p.url].slice(-4) : mine.filter((u) => u !== p.url))} />
              <span className="min-w-0"><span className="font-medium text-ink">{p.title}</span><span className="block truncate text-xs text-sky-700">{p.url}</span><span className="mt-0.5 line-clamp-2 break-words text-xs text-ink-soft">{p.snippet}</span></span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={!mine.length || busy} onClick={() => onUse(pages.filter((p) => mine.includes(p.url)))}>Yes, research with these</button>
        <button type="button" className="btn-ghost" onClick={onNone}>None of these</button>
      </div>
    </div>
  );
}

/* ---------- Buyers online ---------- */

export function TalkView({ talk }: { talk: Said[] }) {
  return (
    <div className="mt-5 border-t border-line pt-4">
      <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-ink">What buyers say online</h3><CopyButton text={talkText(talk)} /></div>
      <p className="mt-1 text-xs text-ink-faint">Copied from public forums and review sites. Most are about other sellers, so use them to see what buyers want and fear.</p>
      <ul className="mt-3 grid gap-4 text-sm md:grid-cols-2">
        {talk.map((s) => (
          <li key={s.quote}>
            <p className="break-words text-ink">“{s.quote}”</p>
            <p className="mt-0.5 flex gap-2 text-xs"><span className="shrink-0 text-ink-faint">{s.about}</span>{s.you && <span className="shrink-0 font-medium text-beam-600">Has your name: is it you?</span>}<a href={s.url} target="_blank" rel="noopener noreferrer" className="truncate text-sky-700 hover:underline">{s.title}</a></p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- The path ---------- */

const TOOL_LABEL: Record<PathTool, string> = {
  ads: "Write the ads", script: "Write the reel", plan: "Plan the month", voices: "Read your customers' words", health: "Do the health check", results: "Judge your ads",
};

function Proof({ numbers, findings }: { numbers: number[]; findings: Finding[] }) {
  return (
    <ul className="mt-3 space-y-1.5 border-l-2 border-sky-300 pl-3 text-xs text-ink-soft">
      {numbers.map((n) => {
        const f = findings[n - 1];
        return (
          <li key={n} className="break-words">
            <span className="font-medium text-sky-700">{KINDS[f.kind]}:</span> {f.text}
            {f.url && <a href={f.url} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex items-center gap-0.5 text-sky-700 hover:underline">Source <ArrowUpRight className="h-3 w-3" /></a>}
          </li>
        );
      })}
    </ul>
  );
}

export function PathView({ path, stale, onDone, onOpen }: { path: Path; stale: boolean; onDone: (step: number, done: boolean) => void; onOpen: (tool: PathTool) => void }) {
  const now = nextStep(path);
  const finished = path.steps.filter((s) => s.done).length;
  return (
    <div className="space-y-5">
      {(stale || !now) && <p className="rounded-xl bg-sky-100 px-4 py-3 text-sm text-sky-700">{!now ? "All steps done. Update your path to get the next ones." : "Orbit has learned more since it drew this path. Update it to use everything."}</p>}
      <section className="rounded-3xl bg-sun-100 p-6 text-sm sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold text-sun-700">Your biggest opening</h3>
          <CopyButton text={pathText(path)} />
        </div>
        <p className="display mt-2 max-w-3xl text-2xl leading-snug text-ink sm:text-3xl">{path.opening}</p>
        <Proof numbers={path.proof} findings={path.findings} />
      </section>

      <Box title={finished ? `Your path: ${finished} of ${path.steps.length} done` : "Your path, in order"}>
        <ol className="divide-y divide-line">
          {path.steps.map((s, i) => (
            <li key={s.title} className="flex gap-4 py-6 first:pt-2 last:pb-1">
              <input type="checkbox" aria-label={`Done: ${s.title}`} className="mt-1.5 h-5 w-5 shrink-0 accent-sage-700" checked={!!s.done} onChange={(e) => onDone(i, e.target.checked)} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-xs">
                  {s === now && <span className="rounded-full bg-sun-500 px-2.5 py-0.5 font-semibold text-ink">Start here</span>}
                  <span className="text-ink-faint">{WHEN[s.when]}</span>
                </p>
                <h4 className={`mt-1 text-lg font-semibold leading-snug ${s.done ? "text-ink-faint line-through" : "text-ink"}`}>{i + 1}. {s.title}</h4>
                {!s.done && (
                  <div className="grid gap-x-10 gap-y-4 lg:grid-cols-[1fr_15rem]">
                    <div>
                      <p className="mt-1 text-ink">{s.how}</p>
                      <p className="mt-2"><span className="font-medium text-ink">Why:</span> {s.why}</p>
                      <Proof numbers={s.proof} findings={path.findings} />
                    </div>
                    {(s.watch || s.tool) && (
                      <div className="space-y-3 lg:border-l lg:border-line lg:pl-6">
                        {s.watch && <p><span className="block font-medium text-ink">Count this</span> {s.watch}</p>}
                        {s.tool && <button type="button" className="btn-outline" onClick={() => onOpen(s.tool as PathTool)}>{TOOL_LABEL[s.tool]}</button>}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Box>

      {path.ideas.length > 0 && (
        <Box title="More ideas to try">
          <ul className="grid gap-x-8 gap-y-6 md:grid-cols-2">
            {path.ideas.map((x) => (
              <li key={x.text}>
                <p className="text-ink">{x.text}</p>
                <details className="mt-1 text-xs"><summary className="cursor-pointer text-ink-faint">What it&apos;s based on</summary><Proof numbers={x.proof} findings={path.findings} /></details>
              </li>
            ))}
          </ul>
        </Box>
      )}
      <p className="text-xs text-ink-faint">Buyers&apos; words are copied exactly; market lines are Orbit&apos;s summary of the page they link to, so open the source before you rely on one. What to do about it all is Orbit&apos;s judgement: weigh it against what you know about your business.</p>
    </div>
  );
}
