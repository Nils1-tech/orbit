import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Marketing",
  description:
    "A marketing head for small businesses. Orbit finds your weak point, studies your market, trends, customers and competitors, writes your ads, reels and monthly plan, and tells you what your results mean. Free, no sign-in needed.",
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
