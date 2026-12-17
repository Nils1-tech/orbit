/* Shared content for the marketing site (landing, product, news).
   Edit here to add products or news items. */

export const NAV = [
  { label: "Product", href: "/product" },
  { label: "News", href: "/news" },
  { label: "Open app", href: "/chat" },
];

export type Product = {
  slug: string;
  name: string;
  status: "Live" | "Coming soon";
  tagline: string;
  blurb: string;
  emoji: string;
};

export const PRODUCTS: Product[] = [
  {
    slug: "orbit-bot",
    name: "Orbit Bot",
    status: "Live",
    tagline: "Your multi-model AI workspace.",
    blurb:
      "One private window to research, learn, write, and plan — with guided modes and the right AI model for each task.",
    emoji: "🛰️",
  },
  {
    slug: "orbit-research",
    name: "Orbit Research",
    status: "Coming soon",
    tagline: "Answers grounded in real sources.",
    blurb: "Web research with retrieved citations you can click and verify. No fabricated sources.",
    emoji: "🔭",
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
    title: "Guided modes: Everyday, Research, Study",
    excerpt:
      "Pick a mode and Orbit tunes itself for the job — drafting, researching, or learning — without any setup.",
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
    id: "research-soon",
    title: "Real web research is coming",
    excerpt:
      "Next up: answers backed by retrieved sources with clickable citations — honest about what's known and what isn't.",
    tag: "Roadmap",
    date: "Coming soon",
    gradient: "from-clay-200 via-sky-300 to-sage-500",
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
      "Your keys stay server-side, prompts go only to the provider you pick, and you can delete conversations anytime.",
    tag: "Trust",
    date: "Dec 2026",
    gradient: "from-sage-300 via-sage-500 to-sky-700",
  },
];
