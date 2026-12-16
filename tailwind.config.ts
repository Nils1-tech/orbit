import type { Config } from "tailwindcss";

/* Orbit's visual identity: quiet and warm.
   Warm paper backgrounds, soft ink text, a calm clay accent.
   Deliberately NOT a neon/dark "techy" look — approachable for non-technical users. */
const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: "#faf6f0", // warm cream page
          raised: "#fffdfa", // cards / surfaces
          sunk: "#f1eae0", // subtle wells
        },
        ink: {
          DEFAULT: "#2c2622", // primary text, warm near-black
          soft: "#6b6058", // secondary text
          faint: "#9c9389", // tertiary / placeholders
        },
        line: "#e7ddd0", // hairlines
        clay: {
          50: "#fbf0ea",
          100: "#f6ddd0",
          200: "#edb79f",
          300: "#e29470",
          400: "#d6744a",
          500: "#c85c32", // primary accent (warm terracotta)
          600: "#a94a27",
          700: "#853a1f",
        },
        sage: {
          100: "#e6ece3",
          300: "#a9bd9c",
          500: "#6f8b61", // secondary accent (calm green) for "study"
          700: "#4c6341",
        },
        sky: {
          100: "#e3ecf0",
          300: "#9cbccb",
          500: "#5c879b", // tertiary accent (muted blue) for "research"
          700: "#3f6274",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "ui-serif", "Georgia", "serif"],
      },
      borderRadius: {
        xl: "0.9rem",
        "2xl": "1.25rem",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(44,38,34,0.04), 0 8px 24px -12px rgba(44,38,34,0.12)",
        lift: "0 2px 4px rgba(44,38,34,0.05), 0 18px 40px -16px rgba(44,38,34,0.18)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.2" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease both",
        blink: "blink 1.1s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
