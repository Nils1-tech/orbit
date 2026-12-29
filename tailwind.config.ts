import type { Config } from "tailwindcss";

/* Orbit's look: a night sky, a marigold sun and one blue. Marigold is for the main thing to
   press; blue is for links and choices. Anek, the typeface, is drawn in India and has
   matching Hindi letters. */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: { DEFAULT: "#f2f5fb", raised: "#ffffff", sunk: "#e7ecf6" },
        ink: { DEFAULT: "#13203f", soft: "#48567a", faint: "#647090" },
        line: "#dae2f0",
        night: { DEFAULT: "#0e1a40", soft: "#1b2b5e", line: "#31437c", text: "#c3cff0" },
        sun: { 50: "#fff7e2", 100: "#ffecc0", 200: "#ffdd8f", 300: "#ffcd5e", 400: "#ffc044", 500: "#ffb528", 600: "#f2a30f", 700: "#744700" },
        beam: { 50: "#eef2ff", 100: "#dfe7ff", 200: "#c0cdfd", 300: "#93a9f6", 400: "#5d7dea", 500: "#2f55d4", 600: "#294bc2", 700: "#213c9b" },
        sage: { 50: "#e9f7f0", 100: "#d7f0e3", 200: "#b0dfc8", 300: "#7ac5a1", 500: "#1f8a5b", 600: "#1a764d", 700: "#145f3e" },
        sky: { 100: "#dbf2f6", 300: "#7bc6d3", 500: "#0f8a9d", 700: "#0a6474" },
        stop: { 50: "#fdecea", 200: "#f6c4bd", 500: "#c8321f", 700: "#992415" },
      },
      fontFamily: { sans: ["var(--font-sans)"] },
      // Anek reads small for its size, so each step is a little larger than Tailwind's.
      fontSize: {
        xs: ["0.8125rem", { lineHeight: "1.2rem" }],
        sm: ["0.9375rem", { lineHeight: "1.45rem" }],
        base: ["1.0625rem", { lineHeight: "1.65rem" }],
      },
      borderRadius: { xl: "0.75rem", "2xl": "1.125rem", "3xl": "1.75rem" },
      boxShadow: {
        soft: "0 1px 2px rgba(19,32,63,0.05)",
        lift: "0 18px 40px -18px rgba(19,32,63,0.32)",
      },
      keyframes: {
        rise: { "0%": { opacity: "0", transform: "translateY(10px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        blink: { "0%,80%,100%": { opacity: "0.25" }, "40%": { opacity: "1" } },
      },
      animation: { rise: "rise 0.6s cubic-bezier(0.22,1,0.36,1) both", blink: "blink 1.4s infinite both" },
    },
  },
  plugins: [],
};

export default config;
