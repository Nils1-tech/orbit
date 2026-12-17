"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

// WebGL must run client-side only.
const Hero3D = dynamic(() => import("./Hero3D"), { ssr: false });

export default function HeroSection() {
  return (
    <section className="relative isolate overflow-hidden">
      {/* warm dark backdrop */}
      <div className="absolute inset-0 -z-10 bg-[#1c1510]" />
      <div
        className="absolute inset-0 -z-10 opacity-90"
        style={{
          background:
            "radial-gradient(900px 600px at 70% 20%, rgba(214,116,74,0.35), transparent 60%)," +
            "radial-gradient(700px 500px at 20% 80%, rgba(92,135,155,0.25), transparent 60%)",
        }}
      />
      {/* 3D scene */}
      <div className="absolute inset-0 -z-10">
        <Hero3D />
      </div>

      <div className="mx-auto flex min-h-[92vh] max-w-6xl flex-col items-center justify-center px-4 py-28 text-center sm:px-6">
        <span className="inline-flex animate-fade-up items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-clay-100 backdrop-blur">
          <Sparkles className="h-3.5 w-3.5 text-clay-300" />
          Now live — Orbit Bot
        </span>

        <h1 className="mt-6 animate-fade-up font-serif text-4xl leading-[1.05] tracking-tight text-[#fdf6ef] sm:text-6xl md:text-7xl">
          One calm place to
          <br />
          <span className="bg-gradient-to-r from-clay-200 via-clay-300 to-sky-300 bg-clip-text text-transparent">
            research, learn &amp; create
          </span>
        </h1>

        <p className="mt-6 max-w-xl animate-fade-up text-base text-[#e7dccf]/80 sm:text-lg">
          Orbit is a friendly AI workspace. Ask questions, pick the right model for the task, and get
          real work done — with guided modes for everyday work, research, and study.
        </p>

        <div className="mt-9 flex animate-fade-up flex-col items-center gap-3 sm:flex-row">
          <Link
            href="/chat"
            className="btn inline-flex bg-clay-500 px-6 py-3 text-base text-white shadow-lift hover:bg-clay-400"
          >
            Open Orbit <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/product"
            className="btn inline-flex border border-white/20 bg-white/5 px-6 py-3 text-base text-[#fdf6ef] backdrop-blur hover:bg-white/10"
          >
            Explore the product
          </Link>
        </div>

        <p className="mt-6 animate-fade-up text-xs text-[#e7dccf]/50">
          Free to start · No credit card · Your prompts go only to the model you choose
        </p>
      </div>

      {/* fade into the warm page below */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-paper" />
    </section>
  );
}
