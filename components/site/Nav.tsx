"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { OrbitWordmark } from "@/components/Logo";
import AuthButton from "@/components/AuthButton";
import { NAV } from "@/lib/site";

/** `night`: the page starts with a night sky, so the menu is light until you scroll past the top. */
export default function Nav({ night = false }: { night?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const dark = night && !scrolled && !open;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-colors ${
        dark ? "on-night border-transparent text-white" : "border-line bg-paper-raised/95 text-ink backdrop-blur"
      }`}
    >
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Orbit home" className="flex">
          <OrbitWordmark />
        </Link>

        <div className="hidden items-center md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={path === n.href ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                dark ? "text-night-text hover:text-white" : path === n.href ? "text-ink" : "text-ink-soft hover:text-ink"
              }`}
            >
              {n.label}
            </Link>
          ))}
          <span className="ml-3 flex items-center gap-2">
            <AuthButton variant={dark ? "night" : "nav"} />
            <Link href="/chat" className="btn-primary">Open Orbit</Link>
          </span>
        </div>

        <button className="-mr-2 rounded-lg p-2 md:hidden" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Menu">
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-line bg-paper-raised px-4 pb-5 pt-2 md:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="block border-b border-line py-3 text-base font-medium text-ink" onClick={() => setOpen(false)}>
              {n.label}
            </Link>
          ))}
          <div className="mt-4 flex items-center gap-2">
            <Link href="/chat" className="btn-primary flex-1 py-3" onClick={() => setOpen(false)}>Open Orbit</Link>
            <AuthButton variant="nav" />
          </div>
        </div>
      )}
    </header>
  );
}
