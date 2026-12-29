import Link from "next/link";
import { OrbitWordmark } from "@/components/Logo";
import { CONTACT_EMAIL } from "@/lib/site";

const LISTS = [
  { title: "Orbit", links: [["What it does", "/product"], ["Marketing", "/marketing"], ["Images", "/image"], ["AI news", "/news"], ["Download", "/download"]] },
  { title: "Start a chat", links: [["Everyday", "/chat#everyday"], ["Research", "/chat#research"], ["Study", "/chat#study"], ["Code", "/chat#code"]] },
];

export default function Footer() {
  const link = "text-night-text hover:text-white";
  return (
    <footer className="on-night bg-night text-white">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-14 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="max-w-xs">
            <OrbitWordmark />
            <p className="mt-3 text-sm text-night-text">Free AI for study, work and business.</p>
          </div>
          {LISTS.map((l) => (
            <div key={l.title} className="text-sm">
              <p className="font-semibold">{l.title}</p>
              <ul className="mt-3 space-y-2">{l.links.map(([name, href]) => <li key={href}><Link href={href} className={link}>{name}</Link></li>)}</ul>
            </div>
          ))}
          <div className="text-sm">
            <p className="font-semibold">Good to know</p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/privacy" className={link}>Privacy</Link></li>
              <li><Link href="/terms" className={link}>Terms</Link></li>
              {CONTACT_EMAIL && <li><a href={`mailto:${CONTACT_EMAIL}`} className={link}>Support</a></li>}
            </ul>
          </div>
        </div>
        <p className="mt-12 border-t border-night-line pt-6 text-xs text-night-text">
          © {new Date().getFullYear()} Orbit. Orbit can make mistakes, so check important information.
        </p>
      </div>
    </footer>
  );
}
