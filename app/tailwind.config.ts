import type { Config } from "tailwindcss";

const c = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const gray = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((n) => [
    n,
    c(`color-gray-${n}`),
  ])
) as Record<number, string>;

const primary = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((n) => [
    n,
    c(`color-primary-${n}`),
  ])
) as Record<number, string>;

const accent = Object.fromEntries(
  [400, 500, 600].map((n) => [n, c(`color-accent-${n}`)])
) as Record<number, string>;

const semanticSteps = [400, 500, 800, 900] as const;
const semantic = (family: "blue" | "green" | "yellow" | "purple" | "red") =>
  Object.fromEntries(semanticSteps.map((n) => [n, c(`color-${family}-${n}`)])) as Record<
    number,
    string
  >;

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)"],
        display: ["var(--font-display)"],
        mono: ["var(--font-mono)"],
      },
      colors: {
        gray,
        primary,
        accent,
        blue: { ...semantic("blue") },
        green: { ...semantic("green") },
        yellow: { ...semantic("yellow") },
        purple: { ...semantic("purple") },
        red: { ...semantic("red") },
      },
      boxShadow: {
        glow: "0 0 0 1px rgb(var(--color-primary-500) / 0.2), 0 20px 50px -20px rgb(var(--color-primary-600) / 0.45)",
        "glow-sm":
          "0 0 30px -8px rgb(var(--color-primary-500) / 0.4)",
      },
    },
  },
  plugins: [],
} satisfies Config;
