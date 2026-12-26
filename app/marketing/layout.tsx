import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Marketing",
  description:
    "Orbit Marketing reads your brand, studies your market with real sources, and writes your ads, reel script and first week's plan. Free, no sign-in needed.",
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
