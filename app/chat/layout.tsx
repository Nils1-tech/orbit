import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Chat",
  description:
    "Orbit's AI workspace — chat with multiple AI models, research with real sources, write code, and learn. Free to start, no sign-in needed.",
};

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
