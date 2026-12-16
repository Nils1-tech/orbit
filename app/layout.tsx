import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Orbit — one place to research, learn, and get work done",
  description:
    "Orbit is a friendly AI workspace for students and employees. Ask questions, pick the right model, research with real sources, learn difficult ideas, and get everyday work done.",
  applicationName: "Orbit",
};

export const viewport: Viewport = {
  themeColor: "#faf6f0",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
