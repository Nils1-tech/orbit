import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";

/* Shared shell + prose styling for Terms / Privacy. Child element styles via
   Tailwind arbitrary variants so the pages stay plain JSX. */
export default function LegalLayout({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-28 lg:pt-36 sm:px-6">
        <h1 className="display text-4xl text-ink sm:text-5xl">{title}</h1>
        <p className="mt-2 text-sm text-ink-faint">Last updated: {updated}</p>
        <div className="mt-8 space-y-4 text-base leading-relaxed text-ink-soft [&_a:hover]:underline [&_a]:text-beam-600 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
}
