import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Chat",
  description:
    "Ask Orbit anything: research with real sources, write, study and code. Free, no sign-in needed.",
};

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
