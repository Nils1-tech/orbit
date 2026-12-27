"use client";

/* Orbit Marketing: a competitor's Google and YouTube ads, looked up in Google's public list. */

import { useState } from "react";
import { ArrowRight, ArrowUpRight, Loader2 } from "lucide-react";
import { adPage, kindName, sellerLine, shownFor, type AdLook, type SeenAd } from "@/lib/marketingAds";

type Props = {
  looks: AdLook[]; theirs: string[]; shops: string[]; busy: boolean; locked: boolean; problem: string;
  onFind: (query: string) => void; onTheirs: (ids: string[]) => void;
};

export function AdSearch({ looks, theirs, shops, busy, locked, problem, onFind, onTheirs }: Props) {
  const [query, setQuery] = useState("");
  const offered = shops.filter((s) => !looks.some((l) => l.query === s));
  return (
    <section className="card mb-4 p-5 text-sm sm:p-6">
      <form onSubmit={(e) => { e.preventDefault(); if (query.trim().length >= 2) onFind(query.trim()); }}>
        <label className="block font-medium text-ink" htmlFor="adsof">Whose Google and YouTube ads?</label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input id="adsof" className="field sm:max-w-xs" maxLength={200} placeholder="Their website, or a brand name" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button type="submit" className="btn-primary" disabled={locked || query.trim().length < 2}>
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Looking them up… about 10 seconds</> : <>Find their ads <ArrowRight className="h-4 w-4" /></>}
          </button>
        </div>
        <p className="mt-1.5 text-xs text-ink-faint">A website is exact. A name can belong to several businesses, so you&apos;ll be asked which one is right.</p>
        {offered.length > 0 && (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-faint">
            From your research:
            {offered.map((s) => <button key={s} type="button" className="chip" disabled={locked} onClick={() => onFind(s)}>{s}</button>)}
          </p>
        )}
        {problem && <p role="alert" className="mt-3 text-clay-700">{problem}</p>}
      </form>
      {looks.map((l) => <Look key={l.query} look={l} theirs={theirs} onTheirs={onTheirs} />)}
      {looks.length > 0 && (
        <p className="mt-5 text-xs text-ink-faint">
          From Google&apos;s public Ads Transparency Center. Google doesn&apos;t say what an ad cost or sold. One that keeps running for months is the best hint that it pays. Orbit reads the words of the longest-running ones.
        </p>
      )}
    </section>
  );
}

function Look({ look, theirs, onTheirs }: { look: AdLook; theirs: string[]; onTheirs: (ids: string[]) => void }) {
  const [all, setAll] = useState(false);
  const chosen = look.ads.filter((a) => theirs.includes(a.by));
  const shown = all ? chosen : chosen.slice(0, 6);
  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="break-words font-serif text-lg text-ink">{look.query}</h3>
      {!look.sellers.length && (
        <p className="mt-1 text-ink-soft">
          Google lists no ads for {look.site ? "this website" : "this name"}{look.india ? " in India" : ""}. {look.site ? "They may advertise only on Instagram and Facebook, or not at all." : "Try their website instead."}
        </p>
      )}
      {look.sellers.length > 0 && (
        <fieldset className="mt-2">
          <legend className="text-xs text-ink-faint">{look.site ? "These advertisers send people to this website. Untick any that aren't your competitor." : "Which of these is your competitor? Tick only the right one."}</legend>
          <ul className="mt-2 space-y-2">
            {look.sellers.slice(0, 8).map((s) => (
              <li key={s.id}>
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-clay-500" checked={theirs.includes(s.id)} onChange={(e) => onTheirs(e.target.checked ? [...theirs, s.id] : theirs.filter((t) => t !== s.id))} />
                  <span className="min-w-0 break-words"><span className="font-medium text-ink">{s.name}</span><br /><span className="text-ink-soft">{sellerLine(s, look)}</span></span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      {shown.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {shown.map((a) => <Ad key={a.id} ad={a} india={look.india} />)}
        </ul>
      )}
      {chosen.length > 0 && !chosen.some((a) => a.words) && <p className="mt-3 text-xs text-ink-soft">Orbit couldn&apos;t read the words in these: most are inside a picture. Open them, and paste what they say below if you want them studied.</p>}
      {chosen.length > 6 && <button type="button" className="mt-3 text-xs font-medium text-clay-600 hover:underline" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show ${chosen.length - 6} more`}</button>}
    </div>
  );
}

function Ad({ ad, india }: { ad: SeenAd; india: boolean }) {
  const [broken, setBroken] = useState(false);
  const picture = ad.video ? `https://i.ytimg.com/vi/${ad.video}/mqdefault.jpg` : ad.image;
  const [first, ...rest] = ad.words.split("\n");
  return (
    <li className="flex min-w-0 flex-col rounded-xl border border-line p-3.5">
      {picture && !broken && (
        <img src={picture} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="mb-3 h-36 w-full rounded-lg bg-paper-sunk object-contain" />
      )}
      <p className="text-xs text-ink-faint"><span className="inline-block first-letter:uppercase">{ad.video ? "YouTube video" : kindName(ad.kind)}</span>{shownFor(ad) && `, ${shownFor(ad)}`}</p>
      {ad.words && <p className="mt-1.5 break-words font-medium text-ink">{first}</p>}
      {rest.length > 0 && <p className="mt-0.5 break-words text-ink-soft">{rest.join(" ")}</p>}
      <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2.5 text-xs">
        <a className="inline-flex items-center gap-1 text-sky-700 hover:underline" href={adPage(ad, india)} target="_blank" rel="noopener noreferrer">See it on Google <ArrowUpRight className="h-3 w-3" /></a>
        {ad.video && <a className="inline-flex items-center gap-1 text-sky-700 hover:underline" href={`https://www.youtube.com/watch?v=${ad.video}`} target="_blank" rel="noopener noreferrer">Watch <ArrowUpRight className="h-3 w-3" /></a>}
      </p>
    </li>
  );
}
