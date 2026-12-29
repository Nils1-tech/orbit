import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Images",
  description:
    "Describe a picture and get it, free. Pick a shape, add a style and download. No sign-in needed.",
};

export default function ImageLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
