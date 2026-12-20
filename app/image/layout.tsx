import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Images",
  description:
    "Orbit Images — turn a text prompt into an image, free. Pick a size, add a style, generate and download. No sign-in needed.",
};

export default function ImageLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
