import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Marketing",
  description:
    "A marketing head for small businesses. Give Orbit your business name or website: it researches your market, trends, competitors and what buyers say, shows you what to do first and why, then writes your ads, reels and monthly plan. Free, no sign-in needed.",
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
