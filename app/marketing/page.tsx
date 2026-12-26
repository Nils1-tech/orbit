"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Download, Loader2, RefreshCw, Trash2 } from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import ChatMarkdown from "@/components/ChatMarkdown";
import { AdsView, CopyButton, PlanView, ScriptView, saveFile } from "@/components/marketing/Results";
import { checkSignedIn } from "@/lib/sync";
import { clearMarketing, loadMarketing, saveMarketing } from "@/lib/store";
import {
  EMPTY_BUSINESS, GOALS, LANGUAGES, REEL_LENGTHS, REEL_STYLES, googleText, planText, scriptText, socialText,
  type AdPack, type Business, type MarketingPlan, type ReelScript, type Step,
} from "@/lib/marketing";
import type { Citation } from "@/lib/types";

export type MarketingWork = {
  business: Business;
  brief: string;
  page: "read" | "failed" | "none";
  research: string;
  sources: Citation[];
  skipped: boolean;
  ads: AdPack | null;
  script: ReelScript | null;
  seconds: number;
  style: string;
  plan: MarketingPlan | null;
  /** Per result: statements the owner never made, to check before posting. */
  claims: Partial<Record<Step, string[]>>;
};

const BLANK: MarketingWork = {
  business: EMPTY_BUSINESS, brief: "", page: "none", research: "", sources: [], skipped: false,
  ads: null, script: null, seconds: 30, style: REEL_STYLES[0], plan: null, claims: {},
};

const TABS = [
  { id: "ads", label: "Ads", make: "Write my ads", about: "Three Instagram and Facebook ads, a Google Search ad and a WhatsApp message." },
  { id: "script", label: "Reel script", make: "Write my reel", about: "Scene by scene: what to shoot, what to say, what to put on screen." },
  { id: "plan", label: "7-day plan", make: "Plan my week", about: "Where to spend the budget and what to do each day." },
] as const;
type Tab = (typeof TABS)[number]["id"];

const WAIT: Record<Step, string> = {
  brand: "Reading your brand… about 5 seconds",
  research: "Searching the web and reading what it found… about 10 seconds",
  ads: "Writing and checking your ads… about 10 seconds",
  script: "Writing and checking your reel… about 10 seconds",
  plan: "Planning your week… about 10 seconds",
};

export default function MarketingStudio() {
  const [work, setWork] = useState<MarketingWork>(BLANK);
  const [tab, setTab] = useState<Tab>("ads");
  const [busy, setBusy] = useState<Step | null>(null);
  const [error, setError] = useState<{ step: Step; text: string } | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const briefRef = useRef<HTMLElement>(null);
  const researchRef = useRef<HTMLElement>(null);
  const makeRef = useRef<HTMLElement>(null);
  const started = useRef(false);

  const b = work.business;
  const patch = (fields: Partial<MarketingWork>) => { started.current = true; setWork((w) => ({ ...w, ...fields })); };
  const edit = (fields: Partial<Business>) => { started.current = true; setWork((w) => ({ ...w, business: { ...w.business, ...fields } })); };

  // Same rule as chat: kept on this device only when signed in, wiped when signed out, and
  // left alone when we couldn't tell.
  useEffect(() => {
    checkSignedIn().then((yes) => {
      setSignedIn(yes);
      if (yes === false) clearMarketing();
      const saved = yes ? loadMarketing<MarketingWork>() : null;
      if (saved?.business && !started.current) setWork({ ...BLANK, ...saved, business: { ...EMPTY_BUSINESS, ...saved.business } });
    });
  }, []);
  useEffect(() => { if (signedIn && started.current) saveMarketing(work); }, [work, signedIn]);

  async function run(step: Step) {
    if (busy) return;
    setBusy(step);
    setError(null);
    try {
      const resp = await fetch("/api/marketing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step, business: b, brief: work.brief, research: work.research, seconds: work.seconds, style: work.style }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setError({ step, text: data.error || "Something went wrong. Please try again." });
        return;
      }
      // A new brief makes everything written from the old one out of date.
      if (step === "brand") patch({ ...BLANK, business: b, seconds: work.seconds, style: work.style, brief: data.brief, page: data.page });
      else if (step === "research") patch({ research: data.research, sources: data.sources });
      else setWork((w) => ({ ...w, [step]: data[step], claims: { ...w.claims, [step]: data.claims ?? [] } }));
      const next = { brand: briefRef, research: researchRef }[step as "brand" | "research"];
      if (next) setTimeout(() => next.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    } catch {
      setError({ step, text: "Couldn't reach Orbit. Check your internet and try again." });
    } finally {
      setBusy(null);
    }
  }

  function downloadKit() {
    const part = (title: string, body: string) => (body ? `${title.toUpperCase()}\n${"=".repeat(title.length)}\n\n${body}\n` : "");
    const kit = [
      part("Brand brief", work.brief),
      part("Market research", work.research && [work.research, "", "Sources", ...work.sources.map((s, i) => `[${i + 1}] ${s.title} ${s.url}`)].join("\n")),
      work.ads ? part("Instagram and Facebook ads", work.ads.social.map((a, i) => `Ad ${i + 1}: ${a.angle}\n\n${socialText(a)}`).join("\n\n---\n\n")) : "",
      work.ads ? part("Google Search ad", googleText(work.ads.google)) : "",
      work.ads ? part("WhatsApp message", work.ads.whatsapp) : "",
      work.script ? part("Reel script", scriptText(work.script)) : "",
      work.plan ? part("7-day plan", planText(work.plan, b.budget)) : "",
    ].filter(Boolean).join("\n\n");
    saveFile(new Blob([kit], { type: "text/plain;charset=utf-8" }), `${b.name || "Orbit"} marketing kit.txt`);
  }

  const ready = !!b.name.trim() && (!!b.sells.trim() || !!b.website.trim());
  const canMake = !!work.brief.trim() && (!!work.research || work.skipped);
  const current = TABS.find((t) => t.id === tab)!;
  const problem = (step: Step) => error?.step === step && <p role="alert" className="mt-3 text-sm text-clay-700">{error.text}</p>;
  const goButton = (step: Step, label: string, off = false) => (
    <button type="button" onClick={() => run(step)} disabled={off || !!busy} className="btn-primary">
      {busy === step ? <><Loader2 className="h-4 w-4 animate-spin" /> {WAIT[step]}</> : <>{label} <ArrowRight className="h-4 w-4" /></>}
    </button>
  );

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-28 sm:px-6">
        <h1 className="max-w-2xl font-serif text-4xl leading-tight text-ink sm:text-5xl">Marketing for your business, from brand to first ad</h1>
        <p className="mt-4 max-w-xl text-ink-soft">
          Orbit reads your brand, looks up your market with real sources, then writes your ads, a reel script and a plan for the week. You check it and post it.
        </p>

        <Stage n={1} title="Your business">
          <form className="card grid gap-5 p-5 sm:grid-cols-2 sm:p-6" onSubmit={(e) => { e.preventDefault(); if (ready) run("brand"); }}>
            <Field label="Business name"><input className="field" required maxLength={80} value={b.name} onChange={(e) => edit({ name: e.target.value })} /></Field>
            <Field label="Website" hint="Optional. Orbit reads this page."><input className="field" inputMode="url" maxLength={300} placeholder="yourshop.in" value={b.website} onChange={(e) => edit({ website: e.target.value })} /></Field>
            <Field wide label="What do you sell?" hint="Add prices, what's special, how long you've been doing it. The more real detail, the better the ads.">
              <textarea className="field min-h-24" maxLength={800} value={b.sells} onChange={(e) => edit({ sells: e.target.value })} />
            </Field>
            <Field label="Who buys from you?"><input className="field" maxLength={300} placeholder="Families, office people, students…" value={b.customers} onChange={(e) => edit({ customers: e.target.value })} /></Field>
            <Field label="City or area"><input className="field" maxLength={120} placeholder="Pune, or all India" value={b.place} onChange={(e) => edit({ place: e.target.value })} /></Field>
            <Field label="What do you want right now?">
              <select className="field" value={b.goal} onChange={(e) => edit({ goal: e.target.value })}>{GOALS.map((g) => <option key={g}>{g}</option>)}</select>
            </Field>
            <Field label="Any offer running?" hint="Leave empty if none. Orbit won't make one up."><input className="field" maxLength={300} value={b.offer} onChange={(e) => edit({ offer: e.target.value })} /></Field>
            <Field label="Ad budget per month" hint="Optional."><input className="field" type="number" inputMode="numeric" min={0} placeholder="5000" value={b.budget || ""} onChange={(e) => edit({ budget: Math.max(0, Number(e.target.value) || 0) })} /></Field>
            <Field label="Write my ads in">
              <select className="field" value={b.language} onChange={(e) => edit({ language: e.target.value as Business["language"] })}>{LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>
            </Field>
            <div className="sm:col-span-2">
              {goButton("brand", work.brief ? "Read my brand again" : "Read my brand", !ready)}
              {work.brief && !busy && <p className="mt-2 text-xs text-ink-faint">This replaces the brief, research and ads below.</p>}
              {problem("brand")}
            </div>
          </form>
        </Stage>

        {work.brief && (
          <Stage n={2} title="Your brand brief" innerRef={briefRef}>
            <div className="card p-5 sm:p-6">
              <p className="text-sm text-ink-soft">
                {work.page === "read" ? "Written from your web page and what you told Orbit. " : work.page === "failed" ? "Orbit couldn't open your link, so this uses only what you typed. " : ""}
                Correct anything that&apos;s wrong: the ads can only use what&apos;s here.
              </p>
              <textarea aria-label="Brand brief" className="field mt-4 min-h-80 leading-relaxed" maxLength={3000} value={work.brief} onChange={(e) => patch({ brief: e.target.value })} />
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {goButton("research", work.research ? "Research again" : "Research my market", !work.brief.trim())}
                {!canMake && !busy && (
                  <button type="button" className="btn-ghost" onClick={() => { patch({ skipped: true }); setTimeout(() => makeRef.current?.scrollIntoView({ behavior: "smooth" }), 60); }}>
                    Skip to ads
                  </button>
                )}
              </div>
              {problem("research")}
            </div>
          </Stage>
        )}

        {work.research && (
          <Stage n={3} title="Your market" innerRef={researchRef}>
            <div className="card p-5 sm:p-6">
              <ChatMarkdown text={work.research} />
              <div className="mt-5 border-t border-line pt-4">
                <div className="flex items-center justify-between"><p className="text-xs font-semibold text-sky-700">Sources</p><CopyButton text={work.research} /></div>
                <ol className="mt-1 space-y-1">
                  {work.sources.map((s, i) => (
                    <li key={s.url} className="flex gap-1.5 text-xs">
                      <span className="shrink-0 text-ink-faint">[{i + 1}]</span>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="truncate text-sky-700 hover:underline">{s.title}</a>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </Stage>
        )}

        {canMake && (
          <Stage n={work.research ? 4 : 3} title="Your campaign" innerRef={makeRef}>
            <div role="tablist" aria-label="Campaign" className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-paper-sunk p-1">
              {TABS.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                  className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-colors ${tab === t.id ? "bg-paper-raised text-ink shadow-soft" : "text-ink-soft hover:text-ink"}`}>
                  {t.label}
                </button>
              ))}
            </div>

            <div role="tabpanel" className="mt-5">
              {tab === "script" && (
                <div className="mb-4 grid gap-4 sm:max-w-xl sm:grid-cols-2">
                  <Field label="Length"><select className="field" value={work.seconds} onChange={(e) => patch({ seconds: Number(e.target.value) })}>{REEL_LENGTHS.map((n) => <option key={n} value={n}>{n} seconds</option>)}</select></Field>
                  <Field label="Style"><select className="field" value={work.style} onChange={(e) => patch({ style: e.target.value })}>{REEL_STYLES.map((s) => <option key={s}>{s}</option>)}</select></Field>
                </div>
              )}
              {!work[tab] && <p className="mb-4 text-sm text-ink-soft">{current.about}</p>}
              <div className="mb-5 flex flex-wrap items-center gap-2">
                {work[tab] && busy !== tab ? (
                  <button type="button" onClick={() => run(tab)} disabled={!!busy} className="btn-outline"><RefreshCw className="h-4 w-4" /> Write again</button>
                ) : goButton(tab, current.make)}
                {(work.ads || work.script || work.plan) && (
                  <button type="button" onClick={downloadKit} className="btn-ghost"><Download className="h-4 w-4" /> Download everything</button>
                )}
              </div>
              {problem(tab)}
              {tab === "ads" && work.ads && <AdsView ads={work.ads} business={b} brief={work.brief} found={work.claims.ads ?? []} />}
              {tab === "script" && work.script && <ScriptView script={work.script} seconds={work.seconds} business={b} brief={work.brief} found={work.claims.script ?? []} />}
              {tab === "plan" && work.plan && <PlanView plan={work.plan} business={b} brief={work.brief} found={work.claims.plan ?? []} />}
            </div>
          </Stage>
        )}

        <div className="mt-14 max-w-2xl space-y-2 text-xs leading-relaxed text-ink-faint">
          <p>
            Orbit writes the campaign; it doesn&apos;t post or spend money for you. AI can be wrong, so check every fact and price before you publish. Your details go to AI, web search and image services to do this work.
          </p>
          <p>
            {signedIn ? "Saved on this device while you're signed in." : signedIn === false ? "Nothing is saved: download your kit before you close this page, or sign in to keep it on this device." : "Download your kit before you close this page."}
            {signedIn && (work.brief || b.name) && (
              <button type="button" className="ml-2 inline-flex items-center gap-1 underline underline-offset-2 hover:text-clay-600" onClick={() => { clearMarketing(); started.current = false; setWork(BLANK); }}>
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

function Stage({ n, title, innerRef, children }: { n: number; title: string; innerRef?: React.Ref<HTMLElement>; children: ReactNode }) {
  return (
    <section ref={innerRef} className="mt-12 scroll-mt-24">
      <h2 className="mb-4 flex items-baseline gap-3 font-serif text-2xl text-ink"><span className="text-clay-500">{n}</span> {title}</h2>
      {children}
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
