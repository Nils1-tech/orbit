"use client";

import { useState } from "react";
import Link from "next/link";
import { Code2, GraduationCap, PencilLine, Search } from "lucide-react";
import ChatMarkdown from "@/components/ChatMarkdown";
import type { ModeId } from "@/lib/types";

type Example = { mode: ModeId; name: string; about: string; icon: typeof Search; ask: string; answer: string; sources?: { title: string; url: string }[] };

/* Real answers, copied from Orbit on 29 December 2026. Cut in places, never reworded: run the
   question again and replace the whole thing if one needs to change. */
const EXAMPLES: Example[] = [
  {
    mode: "everyday", name: "Everyday", icon: PencilLine,
    about: "Write messages and emails, shorten long text, make a plan.",
    ask: "Write a WhatsApp message to my customers: the shop is closed this Monday and opens again on Tuesday at 10.",
    answer: "Hi there! Just letting you know our shop is closed this Monday and opens again on Tuesday at 10:00. Thanks for understanding, and see you soon!",
  },
  {
    mode: "research", name: "Research", icon: Search,
    about: "Answers from today's web, with sources you can open and check.",
    ask: "How many moons does Saturn have?",
    answer: "Saturn has 274 confirmed moons as of March 2025, after 128 new ones were announced then [4]. Sixty-three have official names [2]. This is the current tally, though more small moons could be confirmed in future surveys [4].",
    sources: [
      { title: "APOD: 2019 October 17 - Moons of Saturn - NASA Science", url: "https://science.nasa.gov/image-article/apod-2019-october-17-moons-of-saturn" },
      { title: "Moons of Saturn", url: "https://simple.wikipedia.org/wiki/Moons_of_Saturn" },
      { title: "Saturn Moons: Amount, Sizes, Facts - Telescope Nerd", url: "https://www.telescopenerd.com/celestial-objects/saturn-moons.htm" },
      { title: "How Many Moons Does Saturn Have? 274, and How We Got There", url: "https://saturne.net/en/moons/how-many-moons" },
    ],
  },
  {
    mode: "study", name: "Study", icon: GraduationCap,
    about: "Hard topics in simple words, then flashcards and quizzes.",
    ask: "Why doesn't the Moon fall down to Earth?",
    answer: "It doesn't fall down because it's moving sideways fast enough to keep missing Earth. Gravity pulls it inward, but its forward speed makes it curve around the planet instead of crashing into it. Think of it like tying a ball to a string and swinging it around your head: the string pulls inward, but the ball's speed keeps it circling instead of flying straight at you.",
  },
  {
    mode: "code", name: "Code", icon: Code2,
    about: "Write code, find the bug, or have it explained line by line.",
    ask: "Write a Python function that gives a satellite's speed at a given height above Earth.",
    answer: "Use the circular orbit speed formula: v = sqrt(G * M / (R + h)), where R + h is the distance from Earth's center.\n\n```python\nEARTH_GM = 3.986004418e14\nEARTH_RADIUS = 6371000.0\n\ndef satellite_speed_mps(height_km: float) -> float:\n    if height_km < 0:\n        raise ValueError(\"Height must be zero or positive.\")\n    r = EARTH_RADIUS + height_km * 1000\n    return math.sqrt(EARTH_GM / r)\n```",
  },
];

export default function Examples() {
  const [on, setOn] = useState(1);
  const e = EXAMPLES[on];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[21rem_1fr] lg:gap-12">
      <div role="tablist" aria-label="Modes" aria-orientation="vertical" className="-mx-4 flex min-w-0 gap-1 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:px-0">
        {EXAMPLES.map((x, i) => (
          <button key={x.mode} type="button" role="tab" id={`tab-${x.mode}`} aria-selected={i === on} aria-controls="example" onClick={() => setOn(i)}
            className={`flex shrink-0 gap-3.5 rounded-2xl px-4 py-2.5 text-left transition-colors lg:py-4 ${i === on ? "bg-paper-raised text-ink" : "text-ink-soft hover:bg-paper-raised/60 hover:text-ink"}`}>
            <x.icon className={`mt-0.5 h-5 w-5 shrink-0 ${i === on ? "text-beam-500" : ""}`} />
            <span>
              <span className="block text-base font-semibold">{x.name}</span>
              <span className="mt-0.5 hidden text-sm text-ink-soft lg:block">{x.about}</span>
            </span>
          </button>
        ))}
      </div>

      <div id="example" role="tabpanel" aria-labelledby={`tab-${e.mode}`} className="flex min-h-[25rem] min-w-0 flex-col rounded-3xl bg-paper-raised p-5 sm:p-8">
        <p className="mb-4 text-sm text-ink-soft lg:hidden">{e.about}</p>
        <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-beam-100 px-4 py-2.5 text-base text-ink">{e.ask}</p>
        <div className="mt-6 max-w-2xl text-base"><ChatMarkdown text={e.answer} /></div>
        {e.sources && (
          <ol className="mt-4 space-y-1 text-sm">
            {e.sources.map((s, i) => (
              <li key={s.url} className="flex gap-2">
                <span className="text-ink-faint">[{i + 1}]</span>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="truncate text-sky-700 hover:underline">{s.title}</a>
              </li>
            ))}
          </ol>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-8">
          <p className="text-xs text-ink-faint">A real answer from Orbit on 29 December 2026, shortened.</p>
          <Link href={`/chat#${e.mode}`} className="btn-outline">Ask in {e.name}</Link>
        </div>
      </div>
    </div>
  );
}
