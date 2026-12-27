"use client";

/* The parts of Orbit Marketing that learn and advise: competitors' ads, your results, and
   a conversation with Orbit about what to do next. */

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Loader2, Plus, Send, X } from "lucide-react";
import ChatMarkdown from "@/components/ChatMarkdown";
import { Box, CopyButton } from "@/components/marketing/Results";
import { VERDICTS, changeText, money, ranFor, reviewText, rivalsText, shortDate, type Review, type Rivals, type Turn, type Verdict } from "@/lib/marketingHead";
import type { LanguageId } from "@/lib/marketing";
import type { Citation } from "@/lib/types";

/* ---------- Competitors ---------- */

/** Where anyone can see the ads a business is running now. India-only for people in India. */
function adLibraries(name: string) {
  const india = /^Asia\/(Kolkata|Calcutta)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const q = new URLSearchParams({ active_status: "active", ad_type: "all", country: india ? "IN" : "ALL", q: name.trim(), search_type: "keyword_unordered", media_type: "all" });
  return { meta: `https://www.facebook.com/ads/library/?${q}`, google: `https://adstransparency.google.com/?region=${india ? "IN" : "anywhere"}` };
}

/** `google` offers the link to Google's ad list, for when Orbit can't look it up itself. */
export function RivalsForm({ name, pasted, google, onName, onPaste }: { name: string; pasted: string; google: boolean; onName: (v: string) => void; onPaste: (v: string) => void }) {
  const links = name.trim() ? adLibraries(name) : null;
  return (
    <ol className="card mb-4 space-y-5 p-5 text-sm sm:p-6">
      <li>
        <label className="block font-medium text-ink" htmlFor="rival">1. {google ? "Who is your competitor?" : "Whose Facebook and Instagram ads?"}</label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input id="rival" className="field sm:max-w-xs" maxLength={80} placeholder="Brand or shop name" value={name} onChange={(e) => onName(e.target.value)} />
          {links && (
            <span className="flex flex-wrap gap-2">
              <a className="btn-outline" href={links.meta} target="_blank" rel="noopener noreferrer">See their Facebook and Instagram ads <ArrowUpRight className="h-4 w-4" /></a>
              {google && <a className="btn-ghost" href={links.google} target="_blank" rel="noopener noreferrer">Google ads <ArrowUpRight className="h-4 w-4" /></a>}
            </span>
          )}
        </div>
        <p className="mt-1.5 text-xs text-ink-faint">{google ? "Meta and Google show" : "Facebook and Instagram show"} every business&apos;s running ads to the public. Small shops often run none: try a bigger brand that sells to the same people.</p>
      </li>
      <li>
        <p className="font-medium text-ink">2. Copy a few of their ads</p>
        <p className="mt-1 text-ink-soft">Select the words of 3 to 10 ads, with the &ldquo;Started running on&rdquo; date, and copy. This is easier on a computer.</p>
      </li>
      <li>
        <label className="block font-medium text-ink" htmlFor="pasted">3. Paste them here</label>
        <textarea id="pasted" className="field mt-1.5 min-h-36" maxLength={9000} value={pasted} onChange={(e) => onPaste(e.target.value)} />
      </li>
    </ol>
  );
}

export function RivalsView({ rivals }: { rivals: Rivals }) {
  const longest = rivals.ads[0]?.days ?? null;
  return (
    <div className="space-y-5">
      <Box title={`${rivals.ads.length} competitor ${rivals.ads.length === 1 ? "ad" : "ads"}`} action={<CopyButton text={rivalsText(rivals)} />}>
        <p className="text-xs text-ink-faint">Nobody outside can see how much an ad sells. The best hint is how long it has run: few people keep paying for an ad that loses money.</p>
        <ul className="mt-3 divide-y divide-line">
          {rivals.ads.map((a) => (
            <li key={a.hook} className="py-4">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="rounded-full bg-sky-100 px-2 py-0.5 font-medium text-sky-700">{a.type}</span>
                {ranFor(a) && <span className={`first-letter:uppercase ${a.days === longest && rivals.ads.length > 1 ? "font-semibold text-sage-700" : "text-ink-faint"}`}>{ranFor(a)}{a.days === longest && rivals.ads.length > 1 ? ", the longest here" : ""}</span>}
                {a.who && <span className="text-ink-faint">{a.who}</span>}
                {a.link && <a className="text-sky-700 hover:underline" href={a.link} target="_blank" rel="noopener noreferrer">{a.kind} on Google</a>}
              </p>
              <p className="mt-1.5 break-words text-base text-ink">“{a.hook}”</p>
              <p className="mt-1">{a.why}</p>
              {(a.offer || a.cta) && <p className="mt-1 text-xs text-ink-faint">{[a.offer && `Offer: ${a.offer}`, a.cta && `Asks for: ${a.cta}`].filter(Boolean).join(" · ")}</p>}
              {a.risk && <p className="mt-1 text-xs text-clay-700">Don&apos;t copy without proof: {a.risk}</p>}
            </li>
          ))}
        </ul>
      </Box>
      <div className="grid gap-5 md:grid-cols-2">
        <Box title="What they all do"><Points items={rivals.common} /></Box>
        <Box title="What nobody says"><Points items={rivals.gaps} /></Box>
      </div>
      <Box title="Ideas for your ads"><Points items={rivals.ideas} /></Box>
    </div>
  );
}

/* ---------- Results ---------- */

export type RowInput = { name: string; spend: string; clicks: string; results: string; sales: string };
export const EMPTY_ROW: RowInput = { name: "", spend: "", clicks: "", results: "", sales: "" };
const COLUMNS = [
  { key: "spend", label: "Money spent" }, { key: "clicks", label: "Clicks" },
  { key: "results", label: "Orders or leads" }, { key: "sales", label: "Sales from it" },
] as const;

export function ResultsForm({ rows, keep, onChange, onKeep }: { rows: RowInput[]; keep: string; onChange: (rows: RowInput[]) => void; onKeep: (v: string) => void }) {
  const set = (i: number, fields: Partial<RowInput>) => onChange(rows.map((r, k) => (k === i ? { ...r, ...fields } : r)));
  return (
    <div className="card mb-4 p-5 text-sm sm:p-6">
      <p className="text-ink-soft">Copy these numbers from Ads Manager or Google Ads, one line per ad. Use the same stretch of time each time you check, such as the last 7 days. Leave out what you don&apos;t know.</p>
      <div className="mt-4 space-y-5">
        {rows.map((r, i) => (
          <fieldset key={i} className="grid grid-cols-2 gap-3 border-t border-line pt-4 first:border-0 first:pt-0 md:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_auto] md:items-end">
            <legend className="sr-only">Ad {i + 1}</legend>
            <label className="col-span-2 md:col-span-1"><span className="mb-1 block text-xs text-ink-soft">Ad {i + 1}</span>
              <input className="field" maxLength={60} placeholder="Name of the ad" value={r.name} onChange={(e) => set(i, { name: e.target.value })} /></label>
            {COLUMNS.map((c) => (
              <label key={c.key}><span className="mb-1 block text-xs text-ink-soft">{c.label}</span>
                <input className="field" type="number" inputMode="decimal" min={0} value={r[c.key]} onChange={(e) => set(i, { [c.key]: e.target.value })} /></label>
            ))}
            {rows.length > 1 && (
              <button type="button" aria-label={`Remove ad ${i + 1}`} className="btn-ghost col-span-2 justify-self-start px-2.5 md:col-span-1" onClick={() => onChange(rows.filter((_, k) => k !== i))}><X className="h-4 w-4" /></button>
            )}
          </fieldset>
        ))}
      </div>
      {rows.length < 8 && <button type="button" className="btn-ghost mt-3" onClick={() => onChange([...rows, EMPTY_ROW])}><Plus className="h-4 w-4" /> Add another ad</button>}
      <label className="mt-5 block border-t border-line pt-4">
        <span className="mb-1 block font-medium text-ink">How much do you keep from one order?</span>
        <input className="field sm:max-w-xs" type="number" inputMode="decimal" min={0} value={keep} onChange={(e) => onKeep(e.target.value)} />
        <span className="mt-1.5 block text-xs text-ink-faint">Price minus what the product, packing and delivery cost you. With it, Orbit can tell a loss from a profit. If you count leads, divide it by how many leads make one sale.</span>
      </label>
    </div>
  );
}

const TONE: Record<Verdict, string> = {
  early: "bg-paper-sunk text-ink-soft", more: "bg-sage-100 text-sage-700", keep: "bg-sky-100 text-sky-700",
  change: "bg-clay-100 text-clay-700", loss: "bg-clay-600 text-white", stop: "bg-clay-600 text-white",
};

export function ReviewView({ review, kept }: { review: Review; kept: boolean }) {
  const { rows, total, since } = review;
  const tired = since?.changes.filter((c) => c.name !== "All ads" && c.change >= 30) ?? [];
  const shown = [...new Set(rows.map((r) => r.verdict))];
  const cell = (n: number | null, digits?: number) => (n === null || n === 0 ? "–" : digits ? n.toFixed(digits) : money(n));
  const numbers = (r: Omit<Review["rows"][number], "verdict">) => (
    <>
      <td>{cell(r.spend)}</td><td>{r.results}</td><td>{cell(r.perResult)}</td><td>{cell(r.perClick)}</td><td>{cell(r.back, 1)}</td>
      {!!review.keep && <td className={(r.profit ?? 0) < 0 ? "font-medium text-clay-700" : ""}>{(r.profit ?? 0) < 0 ? `−${money(-r.profit!)}` : money(r.profit ?? 0)}</td>}
    </>
  );
  return (
    <div className="space-y-5">
      <Box title="How your ads did" action={<CopyButton text={reviewText(review)} />}>
        <p className="text-base text-ink">{review.summary}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-right tabular-nums [&_td]:py-2.5 [&_td]:pl-4 [&_th]:pb-2 [&_th]:pl-4 [&_th]:text-xs [&_th]:font-medium [&_th]:text-ink-faint">
            <thead><tr><th className="!pl-0 text-left">Ad</th><th>Spent</th><th>Orders or leads</th><th>Cost of each</th><th>Cost per click</th><th>Sales per 1 spent</th>{!!review.keep && <th>Left after ad cost</th>}<th className="text-left">What to do</th></tr></thead>
            <tbody className="divide-y divide-line border-t border-line text-ink">
              {rows.map((r, i) => (
                <tr key={i}><td className="!pl-0 text-left font-medium">{r.name}</td>{numbers(r)}
                  <td className="text-left"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${TONE[r.verdict]}`}>{VERDICTS[r.verdict].label}</span></td></tr>
              ))}
              {rows.length > 1 && <tr className="text-ink-soft"><td className="!pl-0 text-left">Total</td>{numbers(total)}<td /></tr>}
            </tbody>
          </table>
        </div>
        <ul className="mt-3 space-y-1 text-xs text-ink-faint">{shown.map((v) => <li key={v}><span className="font-medium text-ink-soft">{VERDICTS[v].label}:</span> {VERDICTS[v].means}</li>)}</ul>
      </Box>
      {since && (
        <Box title={`Since ${shortDate(since.date)}`}>
          <ul className="space-y-1.5 text-ink">{since.changes.map((c) => <li key={c.name}>{changeText(c)}</li>)}</ul>
          {tired.length > 0 && <p className="mt-3">When the same ad gets this much costlier, people have often seen it too many times. Try a new picture or first line for {tired.map((c) => c.name).join(", ")}.</p>}
        </Box>
      )}
      <Box title="Do this week"><Points items={review.next} numbered /></Box>
      <div className="grid gap-5 md:grid-cols-2">
        {review.why.length > 0 && <Box title="Likely reasons"><Points items={review.why} /></Box>}
        {review.test && <Box title="Test next"><p>{review.test}</p></Box>}
      </div>
      <p className="text-xs text-ink-faint">These are rules of thumb, not guarantees.{!review.keep && " Sales are not profit: fill in what you keep from one order to see that too."}{" "}
        {kept ? "Enter new numbers next week and Orbit will show what got better or worse." : "Sign in to keep these numbers, and next week Orbit can show what got better or worse."}</p>
    </div>
  );
}

export function Points({ items, numbered }: { items: string[]; numbered?: boolean }) {
  const List = numbered ? "ol" : "ul";
  return <List className={`space-y-1.5 pl-5 ${numbered ? "list-decimal" : "list-disc"}`}>{items.map((x) => <li key={x}>{x}</li>)}</List>;
}

/* ---------- Ask ---------- */

export type AskTurn = Turn & { sources?: Citation[] };

const STARTERS: Record<LanguageId, string[]> = {
  hinglish: ["Is hafte mujhe sabse pehle kya karna chahiye?", "Agla kaunsa tyohar hai jiske liye taiyari karun?", "Customer bolta hai mehenga hai, kya jawab dun?", "Bina paisa kharch kiye customer kaise laun?"],
  english: ["What should I do first this week?", "Which occasion should I prepare for next?", "A customer says it's too expensive. What do I reply?", "How do I get customers without spending money?"],
  hindi: ["इस हफ़्ते सबसे पहले क्या करूँ?", "अगला कौन सा त्योहार है जिसकी तैयारी करूँ?", "ग्राहक कहता है महंगा है, क्या जवाब दूँ?", "बिना पैसे खर्च किए ग्राहक कैसे लाऊँ?"],
};

export function AskView({ chat, language, waiting, locked, problem, onAsk, onRetry }: {
  chat: AskTurn[]; language: LanguageId; waiting: boolean; locked: boolean; problem: string; onAsk: (question: string) => void; onRetry: () => void;
}) {
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (chat.length) end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [chat.length, waiting]);
  const send = (q: string) => { if (q.trim() && !locked) { onAsk(q.trim()); setDraft(""); } };
  return (
    <div className="card p-5 sm:p-6">
      {!chat.length && (
        <>
          <p className="text-sm text-ink-soft">Ask anything about getting customers. Orbit answers with your brief, market, competitors, ads and results in mind.</p>
          <div className="mt-4 flex flex-wrap gap-2">{STARTERS[language].map((q) => <button key={q} type="button" className="chip text-left" disabled={locked} onClick={() => send(q)}>{q}</button>)}</div>
        </>
      )}
      <div className="space-y-5" aria-live="polite">
        {chat.map((t, i) => t.role === "user"
          ? <p key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-clay-100 px-4 py-2.5 text-sm text-ink">{t.content}</p>
          : (
            <div key={i} className="max-w-2xl">
              <ChatMarkdown text={t.content} />
              {!!t.sources?.length && (
                <ol className="mt-2 space-y-0.5 text-xs">{t.sources.map((s, k) => (
                  <li key={s.url} className="flex gap-1.5"><span className="shrink-0 text-ink-faint">[{k + 1}]</span><a href={s.url} target="_blank" rel="noopener noreferrer" className="truncate text-sky-700 hover:underline">{s.title}</a></li>
                ))}</ol>
              )}
              <div className="-ml-2.5 mt-1"><CopyButton text={t.content} /></div>
            </div>
          ))}
        {waiting && <p className="flex items-center gap-2 text-sm text-ink-soft"><Loader2 className="h-4 w-4 animate-spin" /> Thinking about your business…</p>}
        {problem && <p role="alert" className="text-sm text-clay-700">{problem} {chat.at(-1)?.role === "user" && <button type="button" className="font-medium underline underline-offset-2" onClick={onRetry}>Try again</button>}</p>}
        <div ref={end} />
      </div>
      <form className="mt-5 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
        <textarea aria-label="Your question" className="field min-h-12 flex-1" rows={1} maxLength={2000} placeholder="Ask your marketing head…" value={draft} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft); } }} />
        <button type="submit" aria-label="Ask" className="btn-primary h-12" disabled={locked || !draft.trim()}><Send className="h-4 w-4" /></button>
      </form>
    </div>
  );
}
