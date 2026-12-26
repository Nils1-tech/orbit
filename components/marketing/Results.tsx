"use client";

/* What Orbit Marketing writes: ad cards, search ads, reel script and the month's plan. */

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Check, Copy, Download, ImageIcon, Loader2, RefreshCw } from "lucide-react";
import {
  chars, claimsIn, factsOf, googleReady, googleText, planCopy, planText, scriptText, socialText, splitAmounts, spokenSeconds, unprovenClaims,
  GOOGLE_LIMITS, type AdPack, type Business, type MarketingPlan, type ReelScript, type SocialAd,
} from "@/lib/marketing";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked: the text is still selectable */
        }
      }}
      className="btn-ghost px-2.5 py-1.5 text-xs"
    >
      {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {done ? "Copied" : label}
    </button>
  );
}

/** Claims the owner never made. Shown so nobody pays to advertise a mistake. `found` comes from
 *  the second AI pass; `scenes` is camera directions, checked only for figures and promises. */
export function CheckFirst({ copy, facts, found, scenes = "" }: { copy: string; facts: string; found: string[]; scenes?: string }) {
  const said = claimsIn(found, copy);
  const claims = [...said, ...unprovenClaims(`${copy}\n${scenes}`, facts).filter((c) => !said.some((s) => s.toLowerCase().includes(c.toLowerCase())))];
  const blanks = /\[[^\]\n]+\]/.test(copy);
  if (!claims.length && !blanks) return null;
  return (
    <p className="mt-3 flex items-start gap-2 rounded-xl border border-clay-200 bg-clay-50 px-3 py-2 text-xs text-clay-700">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        {claims.length > 0 && <>Not in your brief, so check it&apos;s true before you post: {claims.map((c, i) => <Fragment key={c}>{i > 0 && ", "}<strong>“{c}”</strong></Fragment>)}. </>}
        {blanks && <>Fill in the parts in [brackets].</>}
      </span>
    </p>
  );
}

type Common = { business: Business; brief: string; found: string[] };

export function AdsView({ ads, business, brief, found }: { ads: AdPack } & Common) {
  const facts = factsOf(business, brief);
  const google = [...ads.google.headlines, ...ads.google.descriptions].join("\n");
  return (
    <div className="space-y-8">
      <section>
        <h3 className="text-sm font-semibold text-ink">Instagram and Facebook ads</h3>
        <p className="mt-1 text-xs text-ink-faint">Three different moments to buy. Run them together and keep the one that works.</p>
        <div className="mt-3 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {ads.social.map((ad, i) => <SocialCard key={i} ad={ad} name={business.name} facts={facts} found={found} />)}
        </div>
      </section>

      <section className="card p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-ink">Google Search ad</h3>
          <CopyButton text={googleText(ads.google)} />
        </div>
        <p className="mt-1 text-xs text-ink-faint">
          Every line fits Google&apos;s limits ({GOOGLE_LIMITS.headline} and {GOOGLE_LIMITS.description} characters).
          {!googleReady(ads) && " Too few lines fit this time, so press “Write again” for a full set."}
        </p>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <Lines title="Headlines" lines={ads.google.headlines} max={GOOGLE_LIMITS.headline} />
          <Lines title="Descriptions" lines={ads.google.descriptions} max={GOOGLE_LIMITS.description} />
        </div>
        <CheckFirst copy={google} facts={facts} found={found} />
      </section>

      {ads.whatsapp && (
        <section className="card p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-ink">WhatsApp message for old customers</h3>
            <CopyButton text={ads.whatsapp} />
          </div>
          <p className="mt-3 max-w-xl whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-sage-100 px-4 py-3 text-sm text-ink">{ads.whatsapp}</p>
          <CheckFirst copy={ads.whatsapp} facts={facts} found={found} />
        </section>
      )}
    </div>
  );
}

function Lines({ title, lines, max }: { title: string; lines: string[]; max: number }) {
  return (
    <div>
      <p className="text-xs font-medium text-ink-soft">{title}</p>
      <ul className="mt-1.5 divide-y divide-line">
        {lines.map((l) => (
          <li key={l} className="flex items-baseline justify-between gap-3 py-1.5 text-sm text-ink">
            <span className="min-w-0 break-words">{l}</span>
            <span className="shrink-0 text-xs tabular-nums text-ink-faint">{chars(l)}/{max}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const imageUrl = (brief: string, seed: number) =>
  `https://image.pollinations.ai/prompt/${encodeURIComponent(`${brief}. No text, no letters, no logo.`)}` +
  `?width=1080&height=1080&seed=${seed}&model=flux&nologo=true`;

type Picture = { src: string; blob: Blob };

function SocialCard({ ad, name, facts, found }: { ad: SocialAd; name: string; facts: string; found: string[] }) {
  const [picture, setPicture] = useState<Picture | null>(null);
  const [state, setState] = useState<"idle" | "making" | "failed">("idle");
  const made = useRef<string | null>(null);
  useEffect(() => () => { if (made.current) URL.revokeObjectURL(made.current); }, []);

  async function makeImage() {
    setState("making");
    const url = imageUrl(ad.image || `Product photo for ${name}`, Math.floor(Math.random() * 1e9));
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(75_000) });
      const blob = await r.blob();
      if (!r.ok || !blob.type.startsWith("image/")) throw new Error("no image");
      (await createImageBitmap(blob)).close(); // throws if the file is damaged
      if (made.current) URL.revokeObjectURL(made.current);
      made.current = URL.createObjectURL(blob);
      setPicture({ src: made.current, blob });
      setState("idle");
    } catch {
      setState("failed");
    }
  }

  return (
    <article className="card flex flex-col overflow-hidden">
      <p className="border-b border-line px-4 py-2 text-xs text-ink-soft"><span className="font-medium text-ink">Why this one:</span> {ad.angle}</p>
      <div className="flex items-center gap-2.5 px-4 pt-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-clay-500 text-sm font-semibold text-white">{[...name][0]?.toUpperCase()}</span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold text-ink">{name}</p>
          <p className="text-[11px] text-ink-faint">Sponsored · preview</p>
        </div>
      </div>
      <p className="whitespace-pre-wrap break-words px-4 py-3 text-sm text-ink">{ad.primary}</p>

      <div className="relative aspect-square bg-gradient-to-br from-clay-300 via-clay-500 to-clay-700">
        {picture && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={picture.src} alt={ad.image} className="absolute inset-0 h-full w-full object-cover" />
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-4 pt-14">
          <p className="break-words font-serif text-2xl leading-snug text-white">{ad.headline}</p>
        </div>
        {state === "making" && (
          <div className="absolute inset-0 grid place-items-center bg-ink/40 text-white">
            <span className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Making the picture…</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 bg-paper-sunk px-4 py-3">
        <p className="min-w-0 break-words text-xs text-ink-soft">{ad.description}</p>
        {ad.cta && <span className="shrink-0 rounded-lg border border-line bg-paper-raised px-3 py-1.5 text-xs font-semibold text-ink">{ad.cta}</span>}
      </div>

      <div className="mt-auto px-4 pb-4">
        <CheckFirst copy={[ad.primary, ad.headline, ad.description].join("\n")} facts={facts} found={found} />
        {state === "failed" && (
          <p className="mt-3 text-xs text-clay-700">The free image service didn&apos;t answer. It makes one picture at a time, so wait about 15 seconds and try again.</p>
        )}
        <div className="mt-3 flex flex-wrap gap-1">
          <CopyButton text={socialText(ad)} label="Copy ad" />
          <button type="button" onClick={makeImage} disabled={state === "making"} className="btn-ghost px-2.5 py-1.5 text-xs">
            {picture ? <RefreshCw className="h-3.5 w-3.5" /> : <ImageIcon className="h-3.5 w-3.5" />} {picture ? "New picture" : "Make picture"}
          </button>
          {picture && (
            <button type="button" onClick={() => saveCreative(picture.blob, ad.headline, name)} className="btn-ghost px-2.5 py-1.5 text-xs">
              <Download className="h-3.5 w-3.5" /> Download
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/** The picture with the headline and business name on it, as a 1080×1080 PNG. The words are
 *  drawn here because image models can't spell. */
async function saveCreative(blob: Blob, headline: string, name: string) {
  const size = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  if (!g) return;
  const img = await createImageBitmap(blob);
  const scale = Math.max(size / img.width, size / img.height);
  g.drawImage(img, (size - img.width * scale) / 2, (size - img.height * scale) / 2, img.width * scale, img.height * scale);

  const css = getComputedStyle(document.documentElement);
  const font = (weight: number, px: number, family: string) => `${weight} ${px}px ${css.getPropertyValue(family).trim() || "serif"}`;
  g.font = font(500, 76, "--font-serif");
  const lines: string[] = [];
  for (const word of headline.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && g.measureText(`${last} ${word}`).width <= size - 128) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const top = size - 132 - lines.length * 92;
  const shade = g.createLinearGradient(0, Math.max(0, top - 220), 0, size);
  shade.addColorStop(0, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(0,0,0,0.82)");
  g.fillStyle = shade;
  g.fillRect(0, 0, size, size);
  g.fillStyle = "#fff";
  g.textBaseline = "top";
  lines.forEach((l, i) => g.fillText(l, 64, top + i * 92));
  g.font = font(600, 34, "--font-sans");
  g.fillText(name, 64, size - 96);
  canvas.toBlob((out) => out && saveFile(out, `${name} ad.png`), "image/png");
}

export function saveFile(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = name.replace(/[\\/:*?"<>|]+/g, " ").trim();
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1_000);
}

export function ScriptView({ script, seconds, business, brief, found }: { script: ReelScript; seconds: number } & Common) {
  const spoken = script.scenes.map((s) => s.say).join(" ");
  const total = script.scenes.reduce((n, s) => n + s.seconds, 0);
  const voice = spokenSeconds(spoken);
  let at = 0;
  return (
    <div className="space-y-5">
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-ink">{total}-second reel</h3>
          <div className="flex flex-wrap gap-1">
            {spoken && <CopyButton text={script.scenes.map((s) => s.say).filter(Boolean).join("\n")} label="Copy voiceover" />}
            <CopyButton text={scriptText(script)} label="Copy full script" />
          </div>
        </div>
        {spoken && (
          <p className={`mt-1 text-xs ${voice > seconds * 1.15 ? "text-clay-700" : "text-ink-faint"}`}>
            Spoken at an easy pace, the voiceover takes about {voice} seconds.
            {voice > seconds * 1.15 && " That's too long for this reel, so cut a line or press “Write again”."}
          </p>
        )}
        <ol className="mt-4 divide-y divide-line">
          {script.scenes.map((s, i) => {
            const from = at;
            at += s.seconds;
            return (
              <li key={i} className="grid gap-x-5 gap-y-1.5 py-4 sm:grid-cols-[4.5rem_1fr]">
                <span className="text-xs font-semibold tabular-nums text-clay-600">{from}–{at}s</span>
                <div className="space-y-1.5 text-sm">
                  {s.say && <p className="text-base text-ink">“{s.say}”</p>}
                  <p className="text-ink-soft">{s.show}</p>
                  {s.text && <p className="text-xs text-ink-faint">On screen: <span className="font-medium text-ink">{s.text}</span></p>}
                </div>
              </li>
            );
          })}
        </ol>
        <CheckFirst copy={[spoken, script.caption, ...script.hooks, ...script.scenes.map((s) => s.text)].join("\n")} scenes={script.scenes.map((s) => s.show).join("\n")} facts={factsOf(business, brief)} found={found} />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Box title="Other opening lines to try"><ul className="space-y-2">{script.hooks.map((h) => <li key={h}>{h}</li>)}</ul></Box>
        <Box title="Caption" action={<CopyButton text={`${script.caption}\n\n${script.hashtags.join(" ")}`} />}>
          <p className="whitespace-pre-wrap">{script.caption}</p>
          <p className="mt-3 break-words text-xs text-sky-700">{script.hashtags.join(" ")}</p>
        </Box>
      </div>
    </div>
  );
}

export function PlanView({ plan, business, brief, found }: { plan: MarketingPlan } & Common) {
  const budget = business.budget;
  const amounts = splitAmounts(plan.split, budget);
  return (
    <div className="space-y-5">
      {plan.focus && (
        <div className="grid gap-5 md:grid-cols-2">
          <Box title="Who to win first"><p>{plan.focus.customer}</p></Box>
          <Box title="The one message"><p className="text-base text-ink">{plan.focus.message}</p></Box>
          {plan.focus.offer && <div className="md:col-span-2"><Box title="An offer to consider"><p>{plan.focus.offer}</p><p className="mt-1.5 text-xs text-ink-faint">Your decision. Orbit won&apos;t put it in your ads until you add it to “Any offer running?”.</p></Box></div>}
        </div>
      )}
      {plan.split.length > 0 && (
        <Box title={budget ? `Where to put your ${budget.toLocaleString("en-IN")} a month` : "How to split your ad budget"}>
          <ul className="space-y-4">
            {plan.split.map((s, i) => (
              <li key={s.channel}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium text-ink">{s.channel}</span>
                  <span className="shrink-0 tabular-nums text-ink">{s.percent}%{budget > 0 && ` · ${amounts[i].toLocaleString("en-IN")}`}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-sunk"><div className="h-full rounded-full bg-clay-400" style={{ width: `${s.percent}%` }} /></div>
                <p className="mt-1.5 text-xs">{s.why}</p>
              </li>
            ))}
          </ul>
        </Box>
      )}
      <Box title="Your first 7 days" action={<CopyButton text={planText(plan, budget)} />}>
        <ol className="divide-y divide-line">
          {plan.days.map((d) => (
            <li key={d.day} className="grid gap-x-5 gap-y-1 py-3 sm:grid-cols-[4.5rem_1fr]">
              <span className="text-xs font-semibold text-clay-600">Day {d.day}</span>
              <div>
                <p className="text-ink">{d.task}</p>
                {d.post && <p className="mt-1 text-xs">Post: {d.post}</p>}
              </div>
            </li>
          ))}
        </ol>
        <CheckFirst copy={planCopy(plan)} facts={factsOf(business, brief)} found={found} />
      </Box>
      {!!plan.weeks?.length && (
        <Box title="The rest of the month">
          <ol className="divide-y divide-line">
            {plan.weeks.map((w, i) => (
              <li key={i} className="grid gap-x-5 gap-y-1 py-3 sm:grid-cols-[4.5rem_1fr]">
                <span className="text-xs font-semibold text-clay-600">Week {i + 2}</span>
                <div><p className="font-medium text-ink">{w.goal}</p><p className="mt-1">{w.work}</p></div>
              </li>
            ))}
          </ol>
        </Box>
      )}
      <Box title="How to tell if it's working"><ul className="list-disc space-y-1.5 pl-5">{plan.measure.map((m) => <li key={m}>{m}</li>)}</ul></Box>
    </div>
  );
}

export function Box({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {action}
      </div>
      <div className="mt-3 text-sm text-ink-soft">{children}</div>
    </section>
  );
}
