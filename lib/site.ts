/* Shared content for the marketing site (landing, product, news).
   Edit here to add products or news items. */

/* Canonical site origin for SEO (metadata, sitemap, OG). Set NEXT_PUBLIC_SITE_URL
   on Vercel to your custom domain when you have one; falls back to the Vercel URL. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://orbit-eight-virid.vercel.app"
).replace(/\/+$/, "");
export const SITE_NAME = "Orbit";
export const SITE_TAGLINE = "Your friendly, free AI workspace";
export const SITE_DESCRIPTION =
  "Orbit is a free AI workspace for students and professionals — chat with multiple AI models, research with real web sources, write and understand code, and learn hard topics. No sign-in needed to start.";

/* Public contact for legal pages. Set NEXT_PUBLIC_CONTACT_EMAIL on Vercel to a
   dedicated address (e.g. support@yourdomain) — keep personal email off public pages. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
export const LEGAL_ENTITY = "Orbit";
export const LEGAL_UPDATED = "26 December 2026";

export const NAV = [
  { label: "Product", href: "/product" },
  { label: "Marketing", href: "/marketing" },
  { label: "Images", href: "/image" },
  // Pricing hidden for the free-for-all launch (Orbit is free for everyone). The
  // /pricing page still exists; re-add this entry to bring the tab back.
  { label: "Download", href: "/download" },
  { label: "News", href: "/news" },
  { label: "Open app", href: "/chat" },
];

/* Desktop installers. These point at the rolling "desktop-latest" GitHub Release
   that the Build desktop apps workflow publishes — stable URLs that never change
   between builds. Anyone can download them without a GitHub account. */
export const GITHUB_REPO = "https://github.com/Nils1-tech/orbit";
const DL_BASE = `${GITHUB_REPO}/releases/download/desktop-latest`;

export type Download = {
  os: string;
  file: string;
  href: string;
  note: string;
};

export const DOWNLOADS: Download[] = [
  {
    os: "Windows",
    file: "Orbit-Windows-Setup.exe",
    href: `${DL_BASE}/Orbit-Windows-Setup.exe`,
    note: 'First launch: "More info" → "Run anyway" (unsigned for now).',
  },
  {
    os: "macOS",
    file: "Orbit-macOS.dmg",
    href: `${DL_BASE}/Orbit-macOS.dmg`,
    note: "First launch: right-click the app → Open (unsigned for now).",
  },
  {
    os: "Linux",
    file: "Orbit-Linux.AppImage",
    href: `${DL_BASE}/Orbit-Linux.AppImage`,
    note: "Make it executable (chmod +x), then double-click to run.",
  },
];

/** All releases page — a safe fallback link if a direct asset 404s. */
export const RELEASES_URL = `${GITHUB_REPO}/releases/latest`;

export type Product = {
  slug: string;
  name: string;
  status: "Live" | "Coming soon";
  tagline: string;
  blurb: string;
  emoji: string;
  /** Where "Open" goes; chat when not set. */
  href?: string;
};

export const PRODUCTS: Product[] = [
  {
    slug: "orbit-bot",
    name: "Orbit Bot",
    status: "Live",
    tagline: "Your multi-model AI workspace.",
    blurb:
      "One private window to chat, research with real sources, write code, learn, and plan — four guided modes and the right AI model for each task.",
    emoji: "🛰️",
  },
  {
    slug: "orbit-research",
    name: "Orbit Research",
    status: "Live",
    tagline: "Answers grounded in real sources.",
    blurb:
      "Research mode answers from live web results with clickable citations you can verify — never fabricated sources.",
    emoji: "🔭",
  },
  {
    slug: "orbit-marketing",
    name: "Orbit Marketing",
    status: "Live",
    tagline: "A marketing head for your business.",
    blurb:
      "Give it your business name or website. It researches your market, trends, competitors and what buyers say, shows you what to do first and why, then writes your ads, reels and monthly plan.",
    emoji: "📣",
    href: "/marketing",
  },
  {
    slug: "orbit-teams",
    name: "Orbit for Teams",
    status: "Coming soon",
    tagline: "Shared bots and workspaces.",
    blurb: "Bring Orbit to your team with shared conversations, admin controls, and usage insights.",
    emoji: "🪐",
  },
];

export type NewsItem = {
  id: string;
  title: string;
  excerpt: string;
  tag: string;
  date: string;
  /** Warm gradient for the image placeholder (no external asset needed yet). */
  gradient: string;
};

export const NEWS: NewsItem[] = [
  {
    id: "launch",
    title: "Orbit Bot is live",
    excerpt:
      "Our first product opens to everyone: a friendly AI workspace with guided modes and multiple models in one place.",
    tag: "Announcement",
    date: "Dec 2026",
    gradient: "from-clay-300 via-clay-400 to-clay-600",
  },
  {
    id: "modes",
    title: "Guided modes: Everyday, Research, Study, Code",
    excerpt:
      "Pick a mode and Orbit tunes itself for the job — drafting, researching, learning, or coding — without any setup.",
    tag: "Feature",
    date: "Dec 2026",
    gradient: "from-sky-300 via-sky-500 to-sky-700",
  },
  {
    id: "models",
    title: "Many models, one simple picker",
    excerpt:
      "Fast, Balanced, or More capable — choose the right brain for the task. Providers stay flexible behind the scenes.",
    tag: "Feature",
    date: "Dec 2026",
    gradient: "from-sage-300 via-sage-500 to-sage-700",
  },
  {
    id: "research-live",
    title: "Real web research is live",
    excerpt:
      "Research mode now answers from live web results with clickable citations — honest about what's known and what isn't, and never a fabricated source.",
    tag: "Feature",
    date: "Dec 2026",
    gradient: "from-clay-200 via-sky-300 to-sage-500",
  },
  {
    id: "code-live",
    title: "Orbit Code: your coding sidekick",
    excerpt:
      "A new Code mode writes, explains, fixes, and reviews code — with clean, copy-ready code blocks. Free to use.",
    tag: "Feature",
    date: "Dec 2026",
    gradient: "from-clay-300 via-clay-500 to-sky-700",
  },
  {
    id: "teams-soon",
    title: "Orbit for Teams on the horizon",
    excerpt: "Shared bots, workspaces, and admin controls to bring Orbit to your whole team.",
    tag: "Roadmap",
    date: "Coming soon",
    gradient: "from-clay-400 via-clay-500 to-sky-500",
  },
  {
    id: "privacy",
    title: "Privacy by design",
    excerpt:
      "Signed-out chats aren't saved. Sign in to keep them, and delete them anytime. Prompts go only to the AI services that answer them.",
    tag: "Trust",
    date: "Dec 2026",
    gradient: "from-sage-300 via-sage-500 to-sky-700",
  },
];
