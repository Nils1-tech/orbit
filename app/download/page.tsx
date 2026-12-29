import type { Metadata } from "next";
import { Apple, Download, Monitor, Terminal } from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import { DOWNLOADS, RELEASES_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Download",
  description:
    "Get Orbit for Windows, macOS and Linux: the same Orbit in its own window, one shortcut away.",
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
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-28 sm:px-6 lg:pt-36">
        <h1 className="display max-w-2xl text-4xl leading-[1.06] sm:text-6xl">Orbit on your computer</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
          The same Orbit in its own window, one shortcut away. Your chats and settings are the same as in the browser.
        </p>

        <ul className="mt-10 overflow-hidden rounded-3xl bg-paper-raised">
          {DOWNLOADS.map((d) => {
            const Icon = OS_ICON[d.os] || Download;
            return (
              <li key={d.os} className="flex flex-wrap items-center gap-x-5 gap-y-4 border-b border-line p-6 last:border-0 sm:p-7">
                <Icon className="h-7 w-7 shrink-0 text-ink" />
                <div className="min-w-0 flex-1 basis-56">
                  <h2 className="text-xl font-semibold">{d.os}</h2>
                  <p className="mt-0.5 text-sm text-ink-soft">{d.note}</p>
                </div>
                <a href={d.href} className="btn-primary w-full py-3 sm:w-auto" aria-label={`Download for ${d.os}`}><Download className="h-4 w-4" /> Download</a>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-sm text-ink-soft">
          Download not starting? <a href={RELEASES_URL} className="link">See every version on GitHub</a>.
        </p>

        <div className="mt-16 grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="display text-2xl">Open it from anywhere</h2>
            <p className="mt-2 text-ink-soft">
              Press <kbd className="rounded-md bg-paper-sunk px-1.5 py-0.5 font-sans text-sm font-medium text-ink">Ctrl</kbd> or <kbd className="rounded-md bg-paper-sunk px-1.5 py-0.5 font-sans text-sm font-medium text-ink">Cmd</kbd>, <kbd className="rounded-md bg-paper-sunk px-1.5 py-0.5 font-sans text-sm font-medium text-ink">Shift</kbd> and <kbd className="rounded-md bg-paper-sunk px-1.5 py-0.5 font-sans text-sm font-medium text-ink">O</kbd> together to show or hide Orbit. It also stays in your tray, one click away.
            </p>
          </div>
          <div>
            <h2 className="display text-2xl">Your computer may warn you once</h2>
            <p className="mt-2 text-ink-soft">
              Orbit&apos;s installer isn&apos;t signed with a paid certificate yet, so Windows and macOS can show a warning the first time. On Windows choose <strong className="text-ink">More info</strong>, then <strong className="text-ink">Run anyway</strong>. On a Mac, right-click the app and choose <strong className="text-ink">Open</strong>.
            </p>
          </div>
        </div>

        <p className="mt-16 text-ink-soft">Don&apos;t want to install anything? <a href="/chat" className="link">Use Orbit in your browser</a>.</p>
      </main>
      <Footer />
    </>
  );
}
