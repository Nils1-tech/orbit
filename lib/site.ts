/* Shared content for the public pages. Edit here to add products. */

/* Canonical site origin for SEO (metadata, sitemap, OG). Set NEXT_PUBLIC_SITE_URL
   on Vercel to your custom domain when you have one; falls back to the Vercel URL. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://orbit-eight-virid.vercel.app"
).replace(/\/+$/, "");
export const SITE_NAME = "Orbit";
export const SITE_TAGLINE = "Free AI for study, work and business";
export const SITE_DESCRIPTION =
  "Orbit is a free AI workspace for students and professionals — chat with multiple AI models, research with real web sources, write and understand code, and learn hard topics. No sign-in needed to start.";

/* Public contact for legal pages. Set NEXT_PUBLIC_CONTACT_EMAIL on Vercel to a
   dedicated address (e.g. support@yourdomain) — keep personal email off public pages. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
export const LEGAL_ENTITY = "Orbit";
export const LEGAL_UPDATED = "26 December 2026";

export const NAV = [
  { label: "What it does", href: "/product" },
  { label: "Marketing", href: "/marketing" },
  { label: "Images", href: "/image" },
  // Pricing hidden for the free-for-all launch (Orbit is free for everyone). The
  // /pricing page still exists; re-add this entry to bring the tab back.
  { label: "Download", href: "/download" },
  { label: "News", href: "/news" },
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
    note: "Windows 10 and 11.",
  },
  {
    os: "macOS",
    file: "Orbit-macOS.dmg",
    href: `${DL_BASE}/Orbit-macOS.dmg`,
    note: "Open the file, then drag Orbit to Applications.",
  },
  {
    os: "Linux",
    file: "Orbit-Linux.AppImage",
    href: `${DL_BASE}/Orbit-Linux.AppImage`,
    note: "Allow the file to run as a program, then open it.",
  },
];

/** All releases page — a safe fallback link if a direct asset 404s. */
export const RELEASES_URL = `${GITHUB_REPO}/releases/latest`;

export type Product = { slug: string; name: string; live: boolean; blurb: string; href: string; action: string };

export const PRODUCTS: Product[] = [
  {
    slug: "chat",
    name: "Orbit chat",
    live: true,
    blurb: "Ask questions, write, plan, study and code in one window. Four modes tune Orbit to the job.",
    href: "/chat",
    action: "Open chat",
  },
  {
    slug: "research",
    name: "Research",
    live: true,
    blurb: "Answers from today's web, with numbered sources you can open and check.",
    href: "/chat#research",
    action: "Start researching",
  },
  {
    slug: "marketing",
    name: "Orbit Marketing",
    live: true,
    blurb: "Give it a business name or website. It studies the market and shows what to do first and why, then writes the ads, reels and monthly plan.",
    href: "/marketing",
    action: "Research my business",
  },
  {
    slug: "images",
    name: "Orbit Images",
    live: true,
    blurb: "Describe a picture and get it, in a square, portrait or wide shape.",
    href: "/image",
    action: "Make a picture",
  },
  {
    slug: "teams",
    name: "Orbit for Teams",
    live: false,
    blurb: "Shared chats and one place to manage who can use what.",
    href: "",
    action: "",
  },
];
