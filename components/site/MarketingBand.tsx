import Link from "next/link";
import { BarChart3, CalendarDays, Clapperboard, Compass, Megaphone, MessagesSquare, type LucideIcon } from "lucide-react";

const GIVES: { icon: LucideIcon; name: string; text: string }[] = [
  { icon: Compass, name: "Your path", text: "What to do first, and the facts behind each step." },
  { icon: Megaphone, name: "Competitors' ads", text: "What sellers like you are running, and for how long." },
  { icon: MessagesSquare, name: "Buyers' own words", text: "What people praise and complain about online." },
  { icon: BarChart3, name: "Trends", text: "Which months interest rises, and when to start." },
  { icon: Clapperboard, name: "Ads and reels", text: "Written for Instagram, Facebook, Google and WhatsApp." },
  { icon: CalendarDays, name: "A month's plan", text: "Day by day, with your budget split for you." },
];

export default function MarketingBand() {
  return (
    <section className="bg-sun-500 text-ink">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:gap-16 lg:py-24">
        <div>
          <h2 className="display text-4xl leading-[1.06] sm:text-5xl">A marketing head for your business</h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed">
            Type your business name. Orbit reads your website, studies your market and tells you what to do next. You decide what to post and spend.
          </p>
          <Link href="/marketing" className="btn mt-8 bg-ink px-6 py-3 text-base text-white hover:bg-night-soft">Research my business</Link>
        </div>
        <ul className="grid content-start gap-x-10 gap-y-7 sm:grid-cols-2">
          {GIVES.map((g) => (
            <li key={g.name} className="border-t-2 border-ink pt-3">
              <p className="flex items-center gap-2 text-base font-semibold"><g.icon className="h-5 w-5" /> {g.name}</p>
              <p className="mt-1 text-sm">{g.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
