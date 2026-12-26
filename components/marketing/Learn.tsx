"use client";

/* The parts of Orbit Marketing that find things out first: the health check, customers' own
   words and trends. */

import { useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Points } from "@/components/marketing/Head";
import { Box, CheckFirst, CopyButton } from "@/components/marketing/Results";
import {
  ABOUT, CHECK, LEAKS, MONTHS, changeLine, healthText, seasonLine, trendsText, voicesText,
  type Answers, type Health, type Leak, type Topic, type Trends, type Voices,
} from "@/lib/marketingLearn";
import type { LanguageId } from "@/lib/marketing";

/* ---------- Health check ---------- */

export function HealthForm({ answers, onChange }: { answers: Answers; onChange: (a: Answers) => void }) {
  return (
    <div className="card mb-4 space-y-5 p-5 text-sm sm:p-6">
      {CHECK.map((q, n) => (
        <fieldset key={q.id}>
          <legend className="font-medium text-ink">{n + 1}. {q.ask}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {q.options.map((o, i) => (
              <label key={o} className={`cursor-pointer rounded-full border px-3.5 py-1.5 transition-colors focus-within:ring-2 focus-within:ring-clay-300 ${answers[q.id] === i ? "border-clay-500 bg-clay-50 font-medium text-clay-700" : "border-line text-ink-soft hover:text-ink"}`}>
                <input type="radio" name={`check-${q.id}`} className="sr-only" checked={answers[q.id] === i} onChange={() => onChange({ ...answers, [q.id]: i })} />
                {o}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

/** The tool that helps most with each weak point. */
const NEXT: Partial<Record<Leak, { tab: "ads" | "voices" | "plan"; label: string }>> = {
  known: { tab: "ads", label: "Go to ads" },
  buy: { tab: "voices", label: "Find out what stops them" },
  back: { tab: "ads", label: "Get a message for old customers" },
  grow: { tab: "plan", label: "Go to the month plan" },
};

export function HealthView({ health, facts, found, onOpen }: { health: Health; facts: string; found: string[]; onOpen: (tab: "ads" | "voices" | "plan") => void }) {
  const next = NEXT[health.leak];
  return (
    <div className="space-y-5">
      <Box title="Where you're losing customers" action={<CopyButton text={healthText(health)} />}>
        <p className="font-serif text-2xl text-ink">{LEAKS[health.leak].label}</p>
        <p className="mt-2">{LEAKS[health.leak].means}</p>
        <p className="mt-2">{health.why}</p>
      </Box>
      <Box title="Your one job this week">
        <p className="text-base text-ink">{health.step}</p>
        {health.message && (
          <div className="mt-4">
            <div className="flex items-center justify-between"><p className="text-xs font-semibold text-ink">Words you can use</p><CopyButton text={health.message} /></div>
            <p className="mt-1 max-w-xl whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-sage-100 px-4 py-3 text-ink">{health.message}</p>
            <CheckFirst copy={health.message} facts={facts} found={found} />
          </div>
        )}
        {next && <button type="button" className="btn-outline mt-4" onClick={() => onOpen(next.tab)}>{next.label} <ArrowRight className="h-4 w-4" /></button>}
      </Box>
      <div className="grid gap-5 md:grid-cols-2">
        {health.sign && <Box title="How you'll know it worked"><p>{health.sign}</p></Box>}
        {health.wait && <Box title="Leave this for later"><p>{health.wait}</p></Box>}
      </div>
      <p className="text-xs text-ink-faint">Orbit picks one weak point from your answers. Do this check again in a month: the weak point moves as you fix things.</p>
    </div>
  );
}

/* ---------- Customers' own words ---------- */

const ASK_CUSTOMERS: Record<LanguageId, string> = {
  hinglish: "Namaste! Aapne humse khareeda, uske liye dhanyavaad. Ek chhoti si madad chahiye:\n1. Aapne kis mauke par ya kis zaroorat ke liye liya tha?\n2. Humse na lete to kya lete?\n3. Lene se pehle kis baat ki chinta thi?\nEk line ka jawab bhi kaafi hai.",
  english: "Hello! Thank you for buying from us. Could you help with three quick questions?\n1. What was the occasion, or what did you need it for?\n2. What would you have bought if not ours?\n3. What worried you before buying?\nEven one line helps.",
  hindi: "नमस्ते! हमसे ख़रीदने के लिए धन्यवाद। एक छोटी सी मदद चाहिए:\n1. आपने किस मौक़े पर या किस ज़रूरत के लिए लिया था?\n2. हमसे न लेते तो क्या लेते?\n3. लेने से पहले किस बात की चिंता थी?\nएक लाइन का जवाब भी काफ़ी है।",
};

export function VoicesForm({ said, language, onChange }: { said: string; language: LanguageId; onChange: (v: string) => void }) {
  return (
    <div className="card mb-4 p-5 text-sm sm:p-6">
      <label className="block font-medium text-ink" htmlFor="said">Paste what customers wrote</label>
      <p className="mt-1 text-ink-soft">Google reviews, WhatsApp chats, Instagram comments. Ten or more is best. Complaints help as much as praise.</p>
      <textarea id="said" className="field mt-2 min-h-40" maxLength={9000} value={said} onChange={(e) => onChange(e.target.value)} />
      <p className="mt-1.5 text-xs text-ink-faint">Phone numbers, email addresses and the names WhatsApp puts before each message are taken out before this leaves your device. Remove anything else that&apos;s private.</p>
      <details className="mt-4 border-t border-line pt-4">
        <summary className="cursor-pointer font-medium text-ink">Nothing to paste yet? Send this to five old customers</summary>
        <p className="mt-3 max-w-xl whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-sage-100 px-4 py-3 text-ink">{ASK_CUSTOMERS[language]}</p>
        <div className="-ml-2.5 mt-1"><CopyButton text={ASK_CUSTOMERS[language]} /></div>
      </details>
    </div>
  );
}

const ABOUT_TITLE: Record<(typeof ABOUT)[number], string> = {
  Wants: "What they want", Worry: "What worries them", Loves: "What they love", "Compares with": "What they compare you with",
};

export function VoicesView({ voices }: { voices: Voices }) {
  return (
    <div className="space-y-5">
      <Box title="In their own words" action={<CopyButton text={voicesText(voices)} />}>
        <p className="text-xs text-ink-faint">Copied exactly from what you pasted. Ask a customer before you show their words in an ad.</p>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          {ABOUT.filter((a) => voices.words.some((w) => w.about === a)).map((a) => (
            <div key={a}>
              <h4 className="text-xs font-semibold text-ink">{ABOUT_TITLE[a]}</h4>
              <ul className="mt-2 space-y-2">{voices.words.filter((w) => w.about === a).map((w) => <li key={w.quote} className="break-words text-base text-ink">“{w.quote}”</li>)}</ul>
            </div>
          ))}
        </div>
      </Box>
      <Box title="When they buy">
        {voices.moments.length > 0
          ? <ul className="space-y-3">{voices.moments.map((m) => <li key={m.moment}><p className="text-base text-ink">{m.moment}</p><p className="break-words text-xs text-ink-faint">“{m.quote}”</p></li>)}</ul>
          : <p>None of these messages say what made them buy. Send the three questions above to a few customers: the occasion is the most useful thing to know.</p>}
      </Box>
      {voices.ideas.length > 0 && <Box title="Ideas for your ads"><Points items={voices.ideas} /></Box>}
    </div>
  );
}

/* ---------- Trends ---------- */

const usual = (v: number) => { const p = Math.round((v - 1) * 100); return Math.abs(p) < 3 ? "as usual" : `${Math.abs(p)}% ${p > 0 ? "above" : "below"} usual`; };

/** One year of interest, a bar a month. The darker bars are the busy months. */
function YearChart({ topic }: { topic: Topic }) {
  const [over, setOver] = useState<number | null>(null);
  const top = Math.max(...topic.index, 1.25) * 1.05;
  const now = new Date().getMonth();
  return (
    <figure className="mt-9">
      <div className="relative" onPointerLeave={() => setOver(null)}>
        <div className="relative flex h-36 items-end border-b border-line" aria-hidden>
          {topic.index.map((v, i) => (
            <div key={i} className="flex h-full flex-1 items-end justify-center px-px" onPointerEnter={() => setOver(i)} onPointerDown={() => setOver(i)}>
              <div className={`w-full max-w-6 rounded-t ${topic.peaks.includes(i) ? "bg-sky-700" : "bg-sky-300"} ${over === i ? "opacity-80" : ""}`} style={{ height: `${(v / top) * 100}%` }} />
            </div>
          ))}
          <div className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-ink-faint" style={{ bottom: `${100 / top}%` }} />
        </div>
        {over !== null && (
          <p className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-paper shadow-soft" style={{ left: `${Math.min(80, Math.max(20, ((over + 0.5) / 12) * 100))}%` }}>
            <strong>{usual(topic.index[over])}</strong> in {MONTHS[over]}
          </p>
        )}
        <div className="mt-1.5 flex text-center text-xs text-ink-faint" aria-hidden>
          {MONTHS.map((m, i) => <span key={m} className={`flex-1 ${i === now ? "font-semibold text-ink" : ""}`}><span className="sm:hidden">{m[0]}</span><span className="hidden sm:inline">{m.slice(0, 3)}</span></span>)}
        </div>
      </div>
      <figcaption className="mt-2 text-xs text-ink-faint">Darker bars are the busy months. The dashed line is a usual month. This month is in bold.</figcaption>
      <details className="mt-1 text-xs text-ink-soft">
        <summary className="cursor-pointer">See the numbers</summary>
        <table className="mt-2 tabular-nums"><tbody>{topic.index.map((v, i) => <tr key={i}><th scope="row" className="pr-6 text-left font-normal">{MONTHS[i]}</th><td>{usual(v)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}

export function TrendsView({ trends }: { trends: Trends }) {
  const india = /^Asia\/(Kolkata|Calcutta)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const google = `https://trends.google.com/trends/explore?${new URLSearchParams({ date: "today 5-y", ...(india && { geo: "IN" }), q: trends.search })}`;
  return (
    <div className="space-y-5">
      <Box title="What to do in the next four weeks" action={<CopyButton text={trendsText(trends)} />}>
        <p className="text-base text-ink">{trends.now}</p>
        {trends.later && <p className="mt-3"><span className="font-medium text-ink">Then prepare:</span> {trends.later}</p>}
      </Box>

      {trends.rising.length > 0 && (
        <Box title="Changing in your market">
          <ul className="space-y-3">
            {trends.rising.map((r) => {
              const s = trends.sources[r.source - 1];
              return <li key={r.text}><p className="text-ink">{r.text}</p>{s && <a href={s.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-sky-700 hover:underline">{s.title}</a>}</li>;
            })}
          </ul>
        </Box>
      )}

      <Box title="When people are interested">
        {trends.season && trends.topics.length > 0 && <p className="text-base text-ink">{trends.season}</p>}
        {trends.topics.length > 0 ? (
          <>
            <p className="mt-2 text-xs text-ink-faint">Counted from how many people read about each topic on English Wikipedia, over the last three years. It covers readers worldwide and shows interest, not sales, so compare it with your own busy months.</p>
            <div className="mt-5 grid gap-8 md:grid-cols-2">
              {trends.topics.map((t) => (
                <section key={t.title}>
                  <h4 className="font-medium text-ink"><a href={t.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{t.title}</a></h4>
                  <p className="mt-1">{seasonLine(t)} {changeLine(t)}</p>
                  <YearChart topic={t} />
                </section>
              ))}
            </div>
          </>
        ) : <p>Orbit couldn&apos;t get reader numbers for your product this time, so there is no chart. The advice above uses only the web pages listed.</p>}
        {trends.search && (
          <p className="mt-5 border-t border-line pt-4">
            Google doesn&apos;t let apps like Orbit read its search trends yet, but you can look for yourself:{" "}
            <a href={google} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline">“{trends.search}” on Google Trends <ArrowUpRight className="h-3.5 w-3.5" /></a>
          </p>
        )}
      </Box>
    </div>
  );
}
