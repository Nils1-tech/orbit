"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { OrbitWordmark } from "@/components/Logo";
import AuthButton from "@/components/AuthButton";
import { NAV } from "@/lib/site";

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors ${
        scrolled ? "border-b border-line bg-paper/80 backdrop-blur" : "border-b border-transparent"
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Orbit home">
          <OrbitWordmark />
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {NAV.slice(0, 5).map((n) => (
            <Link key={n.href} href={n.href} className="btn-ghost">
              {n.label}
            </Link>
          ))}
          <AuthButton variant="nav" />
          <Link href="/chat" className="btn-primary ml-2">
            Open Orbit <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <button
          className="btn-ghost p-2 md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-line bg-paper-raised px-4 py-3 md:hidden">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="block rounded-xl px-3 py-2.5 text-sm text-ink-soft hover:bg-paper-sunk"
              onClick={() => setOpen(false)}
            >
              {n.label}
            </Link>
          ))}
          <Link href="/chat" className="btn-primary mt-2 w-full" onClick={() => setOpen(false)}>
            Open Orbit <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </header>
  );
}
