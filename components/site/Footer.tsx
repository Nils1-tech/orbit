import Link from "next/link";
import { OrbitWordmark } from "@/components/Logo";
import { CONTACT_EMAIL } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="border-t border-line bg-paper-raised">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-8 sm:flex-row">
          <div className="max-w-xs">
            <OrbitWordmark />
            <p className="mt-3 text-sm text-ink-soft">
              One place to research, learn, write, and plan — with the right AI model for the task.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
            <div>
              <p className="mb-2 font-medium text-ink">Product</p>
              <ul className="space-y-1.5 text-ink-soft">
                <li><Link href="/product" className="hover:text-clay-600">Overview</Link></li>
                <li><Link href="/marketing" className="hover:text-clay-600">Marketing</Link></li>
                <li><Link href="/image" className="hover:text-clay-600">Images</Link></li>
                <li><Link href="/news" className="hover:text-clay-600">News</Link></li>
              </ul>
            </div>
            <div>
              <p className="mb-2 font-medium text-ink">Modes</p>
              <ul className="space-y-1.5 text-ink-soft">
                <li><Link href="/chat" className="hover:text-clay-600">Everyday</Link></li>
                <li><Link href="/chat" className="hover:text-clay-600">Research</Link></li>
                <li><Link href="/chat" className="hover:text-clay-600">Study</Link></li>
                <li><Link href="/chat" className="hover:text-clay-600">Code</Link></li>
              </ul>
            </div>
            <div>
              <p className="mb-2 font-medium text-ink">About</p>
              <ul className="space-y-1.5 text-ink-soft">
                <li><Link href="/privacy" className="hover:text-clay-600">Privacy</Link></li>
                <li><Link href="/terms" className="hover:text-clay-600">Terms</Link></li>
                <li>
                  {CONTACT_EMAIL ? (
                    <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-clay-600">Support</a>
                  ) : (
                    <span className="text-ink-faint">Support (soon)</span>
                  )}
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div className="mt-10 border-t border-line pt-6 text-xs text-ink-faint">
          © {new Date().getFullYear()} Orbit. Orbit can make mistakes — check important information.
        </div>
      </div>
    </footer>
  );
}
