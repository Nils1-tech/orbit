"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Download, Loader2, RefreshCw, Trash2 } from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import ChatMarkdown from "@/components/ChatMarkdown";
import { AdsView, CopyButton, PlanView, ScriptView, saveFile } from "@/components/marketing/Results";
import { AskView, EMPTY_ROW, ResultsForm, ReviewView, RivalsForm, RivalsView, type AskTurn, type RowInput } from "@/components/marketing/Head";
import { HealthForm, HealthView, TrendsView, VoicesForm, VoicesView } from "@/components/marketing/Learn";
import { IsThisYou, PathView, Progress, TalkView, WhatHappens, type FoundPage, type Task } from "@/components/marketing/Path";
import { AdSearch } from "@/components/marketing/AdSearch";
import { looksText, wordedAds, type AdLook } from "@/lib/marketingAds";
import { filledIn, findingsOf, pathText, talkText, typedOnly, type Path, type Said } from "@/lib/marketingPath";
import { learnedText, madeText, readRows, reviewText, rivalsText, type Review, type Rivals, type Snapshot } from "@/lib/marketingHead";
import { answered, healthText, hidePrivate, trendsText, voicesText, type Answers, type Health, type Trends, type Voices } from "@/lib/marketingLearn";
import { checkSignedIn } from "@/lib/sync";
import { clearMarketing, loadMarketing, saveMarketing } from "@/lib/store";
import {
  EMPTY_BUSINESS, GOALS, LANGUAGES, REEL_LENGTHS, REEL_STYLES, factsOf, googleText, planText, scriptText, socialText,
  type AdPack, type Business, type MarketingPlan, type ReelScript, type Step,
} from "@/lib/marketing";
import type { Citation } from "@/lib/types";

export type MarketingWork = {
  business: Business;
  brief: string;
  page: "read" | "failed" | "none";
  /** Fields Orbit filled in from their own pages, to check. */
  filled: (keyof Business)[];
  research: string;
  sources: Citation[];
  talk: Said[];
  path: Path | null;
  skipped: boolean;
  ads: AdPack | null;
  script: ReelScript | null;
  seconds: number;
  style: string;
  plan: MarketingPlan | null;
  /** Per result: statements the owner never made, to check before posting. */
  claims: Partial<Record<Step, string[]>>;
  answers: Answers;
  health: Health | null;
  trends: Trends | null;
  /** What customers wrote, as pasted. */
  said: string;
  voices: Voices | null;
  rivalName: string;
  pasted: string;
  rivals: Rivals | null;
  /** Competitors' own websites found in the research. */
  shops: string[];
  /** Google and YouTube ads looked up, and the advertisers the owner says are right. */
  looks: AdLook[];
  theirs: string[];
  rows: RowInput[];
  /** What the owner keeps from one order before ad costs. */
  keep: string;
  results: Review | null;
  /** Earlier result checks, oldest first, one per day. */
  history: Snapshot[];
  chat: AskTurn[];
};

const BLANK: MarketingWork = {
  business: EMPTY_BUSINESS, brief: "", page: "none", filled: [], research: "", sources: [], talk: [], path: null, skipped: false,
  ads: null, script: null, seconds: 30, style: REEL_STYLES[0], plan: null, claims: {},
  answers: {}, health: null, trends: null, said: "", voices: null,
  rivalName: "", pasted: "", rivals: null, shops: [], looks: [], theirs: [], rows: [EMPTY_ROW], keep: "", results: null, history: [], chat: [],
};

const TABS = [
  { id: "path", label: "Your path", make: "Draw my path", about: "What to do first, second and third, the evidence for each, and fresh ideas to try." },
  { id: "health", label: "Health check", make: "Find my weak point", about: "Five quick questions, then the one thing to fix first." },
  { id: "trends", label: "Trends", make: "Check the trends", about: "When interest in what you sell goes up and down, what is changing now, and what to do about it." },
  { id: "voices", label: "Customers", make: "Read their words", about: "Why people really buy, in the words they use. Your best ad lines are usually already in your reviews." },
  { id: "rivals", label: "Competitors", make: "Study these ads", about: "See what your competitors advertise, what they leave unsaid, and what you can say instead." },
  { id: "ads", label: "Ads", make: "Write my ads", about: "Three Instagram and Facebook ads, a Google Search ad and a WhatsApp message." },
  { id: "script", label: "Reel script", make: "Write my reel", about: "Scene by scene: what to shoot, what to say, what to put on screen." },
  { id: "plan", label: "Plan", make: "Plan my month", about: "Who to go after first, where to spend the budget, and what to do each day and week." },
  { id: "results", label: "Results", make: "Judge my results", about: "Ads running? Enter the numbers and Orbit tells you which to stop, change or give more money." },
  { id: "ask", label: "Ask Orbit", make: "", about: "" },
] as const;
type Tab = (typeof TABS)[number]["id"];
/** What the owner found out, which the ads, reel and plan are then built on. */
const LEARNED = { health: "your health check", trends: "the trends", voices: "your customers", rivals: "your competitors", results: "your results" } as const;
const CHECKS = Object.keys(LEARNED) as (keyof typeof LEARNED)[];

const WAIT: Record<Step, string> = {
  lookup: "Looking for you online… about 5 seconds",
  path: "Putting it all together… about 10 seconds",
  brand: "Reading your brand… about 10 seconds",
  research: "Searching the web and reading what it found… about 15 seconds",
  ads: "Writing and checking your ads… about 10 seconds",
  script: "Writing and checking your reel… about 10 seconds",
  plan: "Planning your month… about 10 seconds",
  health: "Finding your weak point… about 5 seconds",
  trends: "Looking up reader numbers and news… about 15 seconds",
  voices: "Reading what they wrote… about 10 seconds",
  findads: "Looking up their ads… about 10 seconds",
  rivals: "Reading their ads… about 10 seconds",
  results: "Checking your numbers… about 5 seconds",
  ask: "Thinking…",
};

const TASKS: Task[] = [
  { id: "brand", label: "Your business", state: "wait", note: "" },
  { id: "research", label: "Your competitors, and what buyers say online", state: "wait", note: "" },
  { id: "trends", label: "Trends in what you sell", state: "wait", note: "" },
  { id: "path", label: "Your path", state: "wait", note: "" },
];
/** Only on servers that can look ads up. */
const AD_TASK: Task = { id: "findads", label: "Your competitors' Google and YouTube ads", state: "wait", note: "" };
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

class StepError extends Error {
  constructor(message: string, readonly status = 0) { super(message); }
}

/** The work after one step's answer came back. A new brief makes everything written from the
 *  old one out of date, but what the owner typed stays. */
function merged(w: MarketingWork, step: Step, data: Record<string, unknown>, today: string): MarketingWork {
  if (step === "brand") {
    const { seconds, style, answers, said, rivalName, pasted, rows, keep, history } = w;
    const business = typedOnly(w.business, w.filled);
    const brief = data.brief as string, page = data.page as MarketingWork["page"];
    const found = page === "read" ? filledIn(brief, business) : {};
    return { ...BLANK, seconds, style, answers, said, rivalName, pasted, rows, keep, history, brief, page, business: { ...business, ...found }, filled: Object.keys(found) as (keyof Business)[] };
  }
  if (step === "research") return { ...w, research: data.research as string, sources: data.sources as Citation[], talk: (data.talk as Said[]) ?? [], shops: (data.shops as string[]) ?? [] };
  if (step === "findads") {
    const looks = data.looks as AdLook[], again = new Set(looks.map((l) => l.query));
    // Ads that lead to a competitor's own website are theirs. A name can be anybody's, so the owner ticks.
    return { ...w, looks: [...looks, ...w.looks.filter((l) => !again.has(l.query))].slice(0, 4), theirs: [...new Set([...w.theirs, ...looks.filter((l) => l.site).flatMap((l) => l.sellers.map((s) => s.id))])] };
  }
  return {
    ...w, [step]: data[step], claims: { ...w.claims, [step]: data.claims ?? [] },
    ...(step === "results" && { history: [...w.history.filter((h) => h.date !== today), { date: today, rows: readRows(w.rows) }].slice(-12) }),
  };
}

export default function MarketingStudio() {
  const [work, setWork] = useState<MarketingWork>(BLANK);
  const [tab, setTab] = useState<Tab>("path");
  const [busy, setBusy] = useState<Step | null>(null);
  const [error, setError] = useState<{ step: Step; text: string } | null>(null);
  /** The one-button run: what is being looked up, and pages that might be the owner's. */
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [found, setFound] = useState<FoundPage[]>([]);
  const [more, setMore] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  /** Whether this server can look up competitors' Google ads. */
  const [adsOn, setAdsOn] = useState(false);
  const briefRef = useRef<HTMLElement>(null);
  const sellsRef = useRef<HTMLTextAreaElement>(null);
  const researchRef = useRef<HTMLElement>(null);
  const makeRef = useRef<HTMLElement>(null);
  const started = useRef(false);

  const b = work.business;
  const patch = (fields: Partial<MarketingWork>) => { started.current = true; setWork((w) => ({ ...w, ...fields })); };
  const edit = (fields: Partial<Business>) => { started.current = true; setWork((w) => ({ ...w, business: { ...w.business, ...fields }, filled: w.filled.filter((f) => !(f in fields)) })); };

  // Same rule as chat: kept on this device only when signed in, wiped when signed out, and
  // left alone when we couldn't tell.
  const form = useRef<HTMLFormElement>(null);
  // Typed before this page's code arrived. Not counted as a start, so saved work still opens over it.
  useEffect(() => {
    if (!form.current) return;
    const early = Object.fromEntries([...new FormData(form.current)].filter(([, v]) => v)) as Partial<Business>;
    setWork((w) => ({ ...w, business: { ...w.business, ...early } }));
  }, []);
  useEffect(() => {
    checkSignedIn().then((yes) => {
      setSignedIn(yes);
      if (yes === false) clearMarketing();
      const saved = yes ? loadMarketing<MarketingWork>() : null;
      if (saved?.business && !started.current) setWork({ ...BLANK, ...saved, business: { ...EMPTY_BUSINESS, ...saved.business } });
    });
  }, []);
  useEffect(() => { fetch("/api/status").then((r) => r.json()).then((s) => setAdsOn(s.adsConnected === true)).catch(() => {}); }, []);
  // Whatever Orbit filled in must be in view, to be checked.
  useEffect(() => { if (work.brief) setMore(true); }, [work.brief !== ""]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (signedIn && started.current) saveMarketing(work); }, [work, signedIn]);

  async function ask(question: string) {
    const chat: AskTurn[] = [...work.chat, { role: "user", content: question }];
    patch({ chat });
    await run("ask", chat);
  }

  const localDay = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, where they are

  async function send(step: Step, w: MarketingWork, extra: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const resp = await fetch("/api/marketing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        step, business: step === "brand" || step === "lookup" ? typedOnly(w.business, w.filled) : w.business, brief: w.brief, research: w.research, learned: learnedText(step === "results" ? { ...w, results: null } : w),
        ...(step === "path" && { findings: findingsOf(w), done: w.path?.steps.filter((s) => s.done).map((s) => s.title).join("\n") }),
        ...(step === "script" && { seconds: w.seconds, style: w.style }),
        ...(step === "health" && { answers: w.answers }),
        ...(step === "voices" && { pasted: hidePrivate(w.said) }),
        ...(step === "rivals" && { pasted: w.pasted, seen: wordedAds(w.looks, w.theirs).slice(0, 12) }),
        ...(step === "results" && { rows: w.rows, keep: w.keep, before: w.history.filter((h) => h.date < localDay()).at(-1) }),
        ...extra,
      }),
    }).catch(() => { throw new StepError("Couldn't reach Orbit. Check your internet and try again."); });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new StepError(data.error || "Something went wrong. Please try again.", resp.status);
    return data;
  }

  const show = (ref: React.RefObject<HTMLElement | null>) => setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  const said = (e: unknown) => (e instanceof StepError ? e.message : "Something went wrong. Please try again.");

  async function run(step: Step, chat: AskTurn[] = [], extra: Record<string, unknown> = {}) {
    if (busy) return;
    started.current = true;
    setBusy(step);
    setError(null);
    setTasks(null);
    try {
      const data = await send(step, work, step === "ask" ? { turns: chat.slice(-9).map(({ role, content }) => ({ role, content })), made: madeText(work.ads, work.plan) } : extra);
      if (step === "ask") setWork((w) => ({ ...w, chat: [...chat, { role: "assistant", content: data.answer as string, sources: data.sources as Citation[] }] }));
      else setWork((w) => merged(w, step, data, localDay()));
      if (step === "brand") show(briefRef);
      if (step === "research") show(researchRef);
      if (step === "path") show(makeRef);
    } catch (e) {
      setError({ step, text: said(e) });
    } finally {
      setBusy(null);
    }
  }

  const openDetails = () => { setMore(true); setTimeout(() => sellsRef.current?.focus(), 60); };

  /** One button: read the business, study its market and trends, then draw the path. With only
   *  a name, Orbit first asks which of the pages it found are really theirs. */
  async function auto(pages: FoundPage[] = []) {
    if (busy) return;
    started.current = true;
    setError(null);
    setFound([]);
    setTasks(null);
    let w = work;
    const jobs = adsOn ? [...TASKS.slice(0, 2), AD_TASK, ...TASKS.slice(2)] : TASKS;
    const tell = (id: string, state: Task["state"], note = "") => setTasks((t) => (t ?? jobs).map((x) => (x.id === id ? { ...x, state, note } : x)));
    const take = async (step: Step, extra = {}) => {
      const data = await send(step, w, extra);
      w = merged(w, step, data, localDay());
      setWork((now) => merged(now, step, data, localDay()));
      return data;
    };
    const lookup = async (sorry: string) => {
      setTasks(null);
      setBusy("lookup");
      const seen = (await send("lookup", w)).found as FoundPage[];
      setFound(seen);
      if (!seen.length) {
        setError({ step: "brand", text: `${sorry}Orbit found nothing online that is clearly “${b.name.trim()}”. Write a line about what you sell, and it will do the rest.` });
        openDetails();
      }
    };
    /** What the first two competitors with their own website show on Google and YouTube. */
    const rivalAds = async () => {
      const queries = w.shops.slice(0, 2);
      if (!queries.length) return tell("findads", "done", "No competitor with its own website to look up. Add one under Competitors");
      tell("findads", "go");
      try {
        const looks = (await take("findads", { queries })).looks as AdLook[], shown = looks.filter((l) => l.sellers.length);
        const n = looks.flatMap((l) => l.sellers).reduce((sum, s) => sum + s.ads, 0);
        tell("findads", "done", n ? `Found ${count(n, "ad")} for ${shown.map((l) => l.query).join(" and ")}` : `Google lists no ads for ${looks.map((l) => l.query).join(" or ")}`);
      } catch (e) {
        tell("findads", "failed", said(e));
      }
    };
    try {
      if (!pages.length && !b.website.trim() && !typedOnly(b, work.filled).sells.trim()) return await lookup("");
      setTasks(jobs);
      setBusy("brand");
      tell("brand", "go");
      try {
        const data = await take("brand", { pages: pages.map(({ url, snippet }) => ({ url, snippet })) });
        tell("brand", "done", w.page === "read" ? `Read ${count(Number(data.pages) || 1, "page")} about you` : w.page === "failed" ? "Couldn't open your page, so this uses what you typed" : "Used what you typed");
      } catch (e) {
        if (e instanceof StepError && e.status === 422 && !pages.length) return await lookup("That link wouldn't open. ");
        setTasks(null);
        setError({ step: "brand", text: said(e) });
        return;
      }

      setBusy("research");
      tell("research", "go");
      tell("trends", "go");
      await Promise.all([
        take("research").then((d) => {
          const talk = (d.talk as Said[]).length;
          tell("research", "done", `Read ${count((d.sources as Citation[]).length, "page")}${talk ? `, kept ${count(talk, "comment")} from real buyers` : ""}`);
          return adsOn ? rivalAds() : undefined;
        }, (e) => { tell("research", "failed", said(e)); if (adsOn) tell("findads", "failed", "This needs your competitors first"); }),
        take("trends").then((d) => {
          const t = d.trends as Trends;
          tell("trends", "done", [t.topics.length && `Three years of interest in ${count(t.topics.length, "topic")}`, t.rising.length && count(t.rising.length, "recent change")].filter(Boolean).join(", "));
        }, (e) => tell("trends", "failed", said(e))),
      ]);
      if (!w.research) { w = { ...w, skipped: true }; setWork((now) => ({ ...now, skipped: true })); }

      setBusy("path");
      tell("path", "go");
      try {
        await take("path");
        tell("path", "done", `${count(w.path!.steps.length, "step")} and ${count(w.path!.ideas.length, "more idea")}`);
      } catch (e) {
        tell("path", "failed", said(e));
      }
      setTab("path");
      show(makeRef);
    } catch (e) {
      setError({ step: "brand", text: said(e) });
    } finally {
      setBusy(null);
    }
  }

  function downloadKit() {
    const part = (title: string, body: string) => (body ? `${title.toUpperCase()}\n${"=".repeat(title.length)}\n\n${body}\n` : "");
    const kit = [
      work.path ? part("Your path", pathText(work.path)) : "",
      part("Brand brief", work.brief),
      part("Market research", work.research && [work.research, "", "Sources", ...work.sources.map((s, i) => `[${i + 1}] ${s.title} ${s.url}`)].join("\n")),
      part("What buyers say online", talkText(work.talk)),
      work.health ? part("Health check", healthText(work.health)) : "",
      work.trends ? part("Trends", trendsText(work.trends)) : "",
      work.voices ? part("What customers say", voicesText(work.voices)) : "",
      part("Competitors' Google and YouTube ads", looksText(work.looks, work.theirs)),
      work.rivals ? part("Competitor ads", rivalsText(work.rivals)) : "",
      work.ads ? part("Instagram and Facebook ads", work.ads.social.map((a, i) => `Ad ${i + 1}: ${a.angle}\n\n${socialText(a)}`).join("\n\n---\n\n")) : "",
      work.ads ? part("Google Search ad", googleText(work.ads.google)) : "",
      work.ads ? part("WhatsApp message", work.ads.whatsapp) : "",
      work.script ? part("Reel script", scriptText(work.script)) : "",
      work.plan ? part("Marketing plan", planText(work.plan, b.budget)) : "",
      work.results ? part("Results", reviewText(work.results)) : "",
    ].filter(Boolean).join("\n\n");
    saveFile(new Blob([kit], { type: "text/plain;charset=utf-8" }), `${b.name || "Orbit"} marketing kit.txt`);
  }

  const ready = !!b.name.trim() && (!!b.sells.trim() || !!b.website.trim());
  const canMake = !!work.brief.trim() && (!!work.research || work.skipped);
  const current = TABS.find((t) => t.id === tab)!;
  // These need something from the owner first.
  const findings = findingsOf(work);
  const stale = !!work.path && JSON.stringify(findings) !== JSON.stringify(work.path.findings);
  const filled = tab === "path" ? findings.length >= 2 : tab === "health" ? answered(work.answers) : tab === "voices" ? work.said.trim().length >= 40 : tab === "rivals" ? work.pasted.trim().length >= 40 || wordedAds(work.looks, work.theirs).length > 0 : tab === "results" ? work.rows.some((r) => Number(r.spend) > 0) : true;
  const isCheck = CHECKS.some((c) => c === tab);
  const learned = CHECKS.filter((c) => work[c]).map((c) => LEARNED[c]);
  /** Shown under a field Orbit filled in from their own pages. */
  const from = (field: keyof Business) => (work.filled.includes(field) ? "Orbit found this on your pages. Correct it if it's wrong." : undefined);
  const problem = (step: Step) => error?.step === step && <p role="alert" className="mt-3 text-sm text-stop-700">{error.text}</p>;
  const goButton = (step: Step, label: string, off = false) => (
    <button type="button" onClick={() => run(step)} disabled={off || !!busy} className="btn-primary">
      {busy === step ? <><Loader2 className="h-4 w-4 animate-spin" /> {WAIT[step]}</> : label}
    </button>
  );

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6 lg:pt-36">
        <h1 className="display max-w-3xl text-4xl leading-[1.06] text-ink sm:text-6xl">A marketing head for your business</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-soft">
          Give Orbit your business name or website. It studies your market and shows you what to do first and why, then writes your ads, reels and monthly plan. You approve, post and spend.
        </p>

        <Stage n={1} title="Your business">
          <div className="grid items-start gap-5 lg:grid-cols-[1fr_21rem]">
          <form ref={form} method="dialog" className="card grid gap-5 rounded-3xl p-5 sm:grid-cols-2 sm:p-7" onSubmit={(e) => { e.preventDefault(); if (b.name.trim()) auto(); }}>
            <Field label="Business name"><input name="name" className="field" required maxLength={80} value={b.name} onChange={(e) => edit({ name: e.target.value })} /></Field>
            <Field label="Website" hint="Orbit reads it and fills in the rest. No website? Leave it empty and Orbit will look for you online."><input name="website" className="field" inputMode="url" maxLength={300} placeholder="yourshop.in" value={b.website} onChange={(e) => edit({ website: e.target.value })} /></Field>
            <Field label="City or area" hint={from("place")}><input name="place" className="field" maxLength={120} placeholder="Pune, or all India" value={b.place} onChange={(e) => edit({ place: e.target.value })} /></Field>
            <Field label="Write my ads in">
              <select name="language" className="field" value={b.language} onChange={(e) => edit({ language: e.target.value as Business["language"] })}>{LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>
            </Field>
            <div className="sm:col-span-2">
              <button type="button" aria-expanded={more} className="flex items-center gap-1.5 text-left text-sm font-medium text-beam-600 hover:underline" onClick={() => setMore(!more)}>
                <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${more ? "rotate-180" : ""}`} /> {more ? "Hide details" : "Add details: what you sell, who buys, offer, budget"}
              </button>
              {!more && <p className="mt-1.5 text-xs text-ink-faint">Optional. Orbit looks these up itself where it can.</p>}
            </div>
            <div className={more ? "contents" : "hidden"}>
              <Field wide label="What do you sell?" hint={from("sells") ?? "Optional if you have a website. Prices, what's special and how long you've been doing it all make the ads better."}>
                <textarea ref={sellsRef} className="field min-h-24" maxLength={800} value={b.sells} onChange={(e) => edit({ sells: e.target.value })} />
              </Field>
              <Field label="Who buys from you?" hint={from("customers")}><input className="field" maxLength={300} placeholder="Families, office people, students…" value={b.customers} onChange={(e) => edit({ customers: e.target.value })} /></Field>
              <Field label="What do you want right now?">
                <select className="field" value={b.goal} onChange={(e) => edit({ goal: e.target.value })}>{GOALS.map((g) => <option key={g}>{g}</option>)}</select>
              </Field>
              <Field label="Any offer running?" hint="Leave empty if none. Orbit won't make one up."><input className="field" maxLength={300} value={b.offer} onChange={(e) => edit({ offer: e.target.value })} /></Field>
              <Field label="Ad budget per month" hint="Optional."><input className="field" type="number" inputMode="numeric" min={0} placeholder="5000" value={b.budget || ""} onChange={(e) => edit({ budget: Math.max(0, Number(e.target.value) || 0) })} /></Field>
            </div>
            <div className="sm:col-span-2">
              <div className="flex flex-wrap items-center gap-2">
                <button type="submit" disabled={!b.name.trim() || !!busy} className="btn-primary">
                  {busy === "lookup" || (busy && tasks) ? <><Loader2 className="h-4 w-4 animate-spin" /> {busy === "lookup" ? WAIT.lookup : `Researching… about ${adsOn ? 40 : 30} seconds`}</> : <>{work.brief ? "Research it all again" : "Research my business"}</>}
                </button>
                {!tasks && <button type="button" className="btn-ghost" disabled={!ready || !!busy} onClick={() => run("brand")}>{busy === "brand" ? <><Loader2 className="h-4 w-4 animate-spin" /> {WAIT.brand}</> : "Go step by step"}</button>}
              </div>
              {work.brief && !busy && <p className="mt-2 text-xs text-ink-faint">This replaces everything below. What you typed stays.</p>}
              {problem("brand")}
            </div>
          </form>
          {tasks ? <Progress tasks={tasks} /> : <WhatHappens ads={adsOn} />}
          </div>
          {found.length > 0 && (
            <IsThisYou name={b.name.trim()} pages={found} busy={!!busy} onUse={auto} onNone={() => { setFound([]); setError({ step: "brand", text: "No problem. Write a line about what you sell, and Orbit will do the rest." }); openDetails(); }} />
          )}
        </Stage>

        {work.brief && (
          <Stage n={2} title="Your brand brief" innerRef={briefRef} fold={!!work.path}>
            <div className="card p-5 sm:p-6">
              <p className="text-sm text-ink-soft">
                {work.page === "read" ? "Written from your own pages and what you told Orbit. " : work.page === "failed" ? "Orbit couldn't open your link, so this uses only what you typed. " : ""}
                Correct anything that&apos;s wrong: the ads can only use what&apos;s here.
              </p>
              <textarea aria-label="Brand brief" className="field mt-4 min-h-80 leading-relaxed" maxLength={3000} value={work.brief} onChange={(e) => patch({ brief: e.target.value })} />
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {goButton("research", work.research ? "Research again" : "Research my market", !work.brief.trim())}
                {!canMake && !busy && (
                  <button type="button" className="btn-ghost" onClick={() => { patch({ skipped: true }); setTimeout(() => makeRef.current?.scrollIntoView({ behavior: "smooth" }), 60); }}>
                    Skip this
                  </button>
                )}
              </div>
              {problem("research")}
            </div>
          </Stage>
        )}

        {work.research && (
          <Stage n={3} title="Your market" innerRef={researchRef} fold={!!work.path}>
            <div className="card p-5 sm:p-6">
              <ChatMarkdown text={work.research} />
              <div className="mt-5 border-t border-line pt-4">
                <div className="flex items-center justify-between"><p className="text-sm font-semibold text-ink">Sources</p><CopyButton text={work.research} /></div>
                <ol className="mt-1 space-y-1">
                  {work.sources.map((s, i) => (
                    <li key={s.url} className="flex gap-1.5 text-xs">
                      <span className="shrink-0 text-ink-faint">[{i + 1}]</span>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="truncate text-sky-700 hover:underline">{s.title}</a>
                    </li>
                  ))}
                </ol>
              </div>
              {work.talk.length > 0 && <TalkView talk={work.talk} />}
            </div>
          </Stage>
        )}

        {canMake && (
          <Stage n={work.research ? 4 : 3} title="Your marketing" innerRef={makeRef}>
            <div role="tablist" aria-label="Your marketing" className="sticky top-16 z-20 -mx-4 flex gap-1 overflow-x-auto bg-paper px-4 py-2.5 [scrollbar-width:none] sm:-mx-6 sm:px-6">
              {TABS.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                  className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition-colors ${tab === t.id ? "bg-ink text-white" : "text-ink-soft hover:bg-paper-sunk hover:text-ink"}`}>
                  {t.label}
                </button>
              ))}
            </div>

            <div role="tabpanel" className="mt-4">
              {tab === "script" && (
                <div className="mb-4 grid gap-4 sm:max-w-xl sm:grid-cols-2">
                  <Field label="Length"><select className="field" value={work.seconds} onChange={(e) => patch({ seconds: Number(e.target.value) })}>{REEL_LENGTHS.map((n) => <option key={n} value={n}>{n} seconds</option>)}</select></Field>
                  <Field label="Style"><select className="field" value={work.style} onChange={(e) => patch({ style: e.target.value })}>{REEL_STYLES.map((s) => <option key={s}>{s}</option>)}</select></Field>
                </div>
              )}
              {tab !== "ask" && !work[tab] && <p className="mb-4 max-w-2xl text-sm text-ink-soft">{current.about}</p>}
              {tab === "health" && <HealthForm answers={work.answers} onChange={(answers) => patch({ answers })} />}
              {tab === "voices" && <VoicesForm said={work.said} language={b.language} onChange={(said) => patch({ said })} />}
              {tab === "rivals" && adsOn && (
                <AdSearch looks={work.looks} theirs={work.theirs} shops={work.shops} busy={busy === "findads"} locked={!!busy} problem={error?.step === "findads" ? error.text : ""}
                  onFind={(query) => run("findads", [], { queries: [query] })} onTheirs={(theirs) => patch({ theirs })} />
              )}
              {tab === "rivals" && <RivalsForm google={!adsOn} name={work.rivalName} pasted={work.pasted} onName={(rivalName) => patch({ rivalName })} onPaste={(pasted) => patch({ pasted })} />}
              {tab === "results" && <ResultsForm rows={work.rows} keep={work.keep} onChange={(rows) => patch({ rows })} onKeep={(keep) => patch({ keep })} />}
              {(tab === "ads" || tab === "script" || tab === "plan") && learned.length > 0 && (
                <p className="mb-4 text-xs text-ink-faint">This will use what Orbit learned from {new Intl.ListFormat("en").format(learned)}.</p>
              )}
              {tab !== "ask" && <div className="mb-5 flex flex-wrap items-center gap-2">
                {work[tab] && busy !== tab ? (
                  <button type="button" onClick={() => run(tab)} disabled={!!busy || !filled} className="btn-outline"><RefreshCw className="h-4 w-4" /> {tab === "path" ? "Update my path" : isCheck ? "Check again" : "Write again"}</button>
                ) : goButton(tab, current.make, !filled)}
                {isCheck && tab !== "health" && work[tab as keyof typeof LEARNED] && !busy && (
                  <button type="button" className="btn-primary" onClick={() => { setTab("ads"); run("ads"); }}>Write ads from this</button>
                )}
                {(work.path || work.ads || work.script || work.plan || learned.length > 0) && (
                  <button type="button" onClick={downloadKit} className="btn-ghost"><Download className="h-4 w-4" /> Download everything</button>
                )}
              </div>}
              {tab !== "ask" && problem(tab)}
              {tab === "path" && !filled && !work.path && <p className="text-sm text-ink-soft">Orbit needs something to go on first: research your market above, or open Trends or Health check.</p>}
              {tab === "path" && work.path && (
                <PathView path={work.path} stale={stale} onOpen={setTab} onDone={(step, done) => patch({ path: { ...work.path!, steps: work.path!.steps.map((s, i) => (i === step ? { ...s, done } : s)) } })} />
              )}
              {tab === "ask" && (
                <AskView chat={work.chat} language={b.language} waiting={busy === "ask"} locked={!!busy} problem={error?.step === "ask" ? error.text : ""} onAsk={ask} onRetry={() => run("ask", work.chat)} />
              )}
              {tab === "health" && work.health && <HealthView health={work.health} facts={factsOf(b, work.brief)} found={work.claims.health ?? []} onOpen={setTab} />}
              {tab === "trends" && work.trends && <TrendsView trends={work.trends} />}
              {tab === "voices" && work.voices && <VoicesView voices={work.voices} />}
              {tab === "rivals" && work.rivals && <RivalsView rivals={work.rivals} />}
              {tab === "results" && work.results && <ReviewView review={work.results} kept={signedIn === true} />}
              {tab === "ads" && work.ads && <AdsView ads={work.ads} business={b} brief={work.brief} found={work.claims.ads ?? []} />}
              {tab === "script" && work.script && <ScriptView script={work.script} seconds={work.seconds} business={b} brief={work.brief} found={work.claims.script ?? []} />}
              {tab === "plan" && work.plan && <PlanView plan={work.plan} business={b} brief={work.brief} found={work.claims.plan ?? []} />}
            </div>
          </Stage>
        )}

        <div className="mt-16 max-w-2xl space-y-2 border-t border-line pt-6 text-xs leading-relaxed text-ink-soft">
          <p>
            Orbit advises and writes; it doesn&apos;t post, spend money or see your ad accounts. AI can be wrong, so check every fact and price before you publish. Your details, and whatever you paste, go to AI, web search and image services to do this work.
          </p>
          <p>
            {signedIn ? "Saved on this device while you're signed in." : signedIn === false ? "Nothing is saved: download your kit before you close this page, or sign in to keep it on this device." : "Download your kit before you close this page."}
            {signedIn && (work.brief || b.name) && (
              <button type="button" className="ml-2 inline-flex items-center gap-1 underline underline-offset-2 hover:text-beam-600" onClick={() => { clearMarketing(); started.current = false; setWork(BLANK); }}>
                <Trash2 className="h-3 w-3" /> Clear it
              </button>
            )}
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

/** `fold` closes the working behind the path once there is one; the owner can open it again. */
function Stage({ n, title, innerRef, fold = false, children }: { n: number; title: string; innerRef?: React.Ref<HTMLElement>; fold?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(!fold);
  useEffect(() => setOpen(!fold), [fold]);
  return (
    <section ref={innerRef} className="mt-14 scroll-mt-24">
      <h2 className="display mb-5 flex items-center gap-3 text-2xl text-ink">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-base text-white">{n}</span> {title}
        {fold && <button type="button" aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} ${title.toLowerCase()}`} className="link text-sm tracking-normal" onClick={() => setOpen(!open)}>{open ? "Hide" : "Show"}</button>}
      </h2>
      {open && children}
    </section>
  );
}

function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ink-faint">{hint}</span>}
    </label>
  );
}
