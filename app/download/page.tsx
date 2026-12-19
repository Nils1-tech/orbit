import type { Metadata } from "next";
import { Download, Monitor, Apple, Terminal, ArrowRight, ShieldCheck, Keyboard } from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import { OrbitMark } from "@/components/Logo";
import { DOWNLOADS, RELEASES_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Download Orbit — desktop app",
  description:
    "Get the Orbit desktop app for Windows, macOS, and Linux. A native window around your Orbit workspace, with a global hotkey.",
};

const OS_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  Windows: Monitor,
  macOS: Apple,
  Linux: Terminal,
};

export default function DownloadPage() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-28 sm:px-6">
        {/* Hero */}
        <div className="text-center">
          <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-line bg-paper-raised shadow-soft">
            <OrbitMark className="h-9 w-9" />
          </div>
          <h1 className="font-serif text-4xl text-ink sm:text-5xl">Get Orbit on your desktop</h1>
          <p className="mx-auto mt-4 max-w-xl text-ink-soft">
            A native window around your Orbit workspace — faster to open, with a global hotkey to
            summon it from anywhere. It runs the same Orbit you use in the browser.
          </p>
        </div>

        {/* Download cards */}
        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {DOWNLOADS.map((d) => {
            const Icon = OS_ICON[d.os] || Download;
            return (
              <div
                key={d.os}
                className="flex flex-col rounded-2xl border border-line bg-paper-raised p-5 shadow-soft"
              >
                <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-line bg-paper">
                  <Icon className="h-5 w-5 text-clay-500" />
                </div>
                <h2 className="font-serif text-xl text-ink">{d.os}</h2>
                <p className="mt-1 flex-1 text-sm text-ink-soft">{d.note}</p>
                <a href={d.href} className="btn-primary mt-4 w-full justify-center">
                  <Download className="h-4 w-4" /> Download
                </a>
                <p className="mt-2 text-center text-[11px] text-ink-faint">{d.file}</p>
              </div>
            );
          })}
        </div>

        {/* Fallback + honesty note */}
        <p className="mt-6 text-center text-sm text-ink-soft">
          Links not working yet? The first build may still be publishing —{" "}
          <a href={RELEASES_URL} className="text-clay-600 underline-offset-2 hover:underline">
            see all releases
          </a>
          .
        </p>

        {/* Reassurance strip */}
        <div className="mt-14 grid gap-4 sm:grid-cols-3">
          <Feature icon={Keyboard} title="Global hotkey">
            Press <kbd className="rounded bg-paper-sunk px-1.5 py-0.5 text-xs">Ctrl/Cmd + Shift + O</kbd>{" "}
            to open or hide Orbit from any app.
          </Feature>
          <Feature icon={ShieldCheck} title="Same private workspace">
            Loads the hosted Orbit — your sign-in, history, and effort dial all work exactly the same.
          </Feature>
          <Feature icon={Monitor} title="Lives in your tray">
            A tray icon keeps Orbit one click away without crowding your taskbar.
          </Feature>
        </div>

        {/* Unsigned note — honest about the first-launch warning */}
        <div className="mt-10 rounded-2xl border border-line bg-paper-sunk/60 p-5 text-sm text-ink-soft">
          <p className="font-medium text-ink">A note on the first launch</p>
          <p className="mt-1.5">
            These installers aren&apos;t code-signed yet, so Windows and macOS may show a warning the
            first time. It&apos;s expected — on Windows choose <strong>More info → Run anyway</strong>,
            and on macOS <strong>right-click the app → Open</strong>. A signing certificate will remove
            the warning in a future release.
          </p>
        </div>

        {/* Prefer the web */}
        <div className="mt-10 text-center">
          <p className="text-ink-soft">Prefer to stay in your browser?</p>
          <a href="/chat" className="btn-outline mt-3">
            Open Orbit on the web <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </main>
      <Footer />
    </>
  );
}

function Feature({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-line bg-paper-raised p-5 shadow-soft">
      <div className="mb-2.5 grid h-10 w-10 place-items-center rounded-xl border border-line bg-paper">
        <Icon className="h-5 w-5 text-sage-500" />
      </div>
      <h3 className="font-medium text-ink">{title}</h3>
      <p className="mt-1 text-sm text-ink-soft">{children}</p>
    </div>
  );
}
