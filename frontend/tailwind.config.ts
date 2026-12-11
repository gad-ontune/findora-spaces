import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        teal: {
          50: "#F1F7F9",
          100: "#DAEDF1",
          200: "#B7DDE6",
          300: "#8FCDDC",
          400: "#4DB3CB",
          500: "#217083",
          600: "#0F3D48",
          700: "#05161A",
          800: "#041013",
          900: "#030C0E",
          950: "#020809",
        },
        ivory: {
          50: "#FFFFFF",
          100: "#FFFFFF",
          200: "#EEF2F3",
          300: "#E1E8E9",
          400: "#D0DADC",
        },
        // Neutral stone used for notes and status surfaces (kept cool so
        // the palette stays in the teal family).
        sand: {
          100: "#EEF1F4",
          200: "#E3E8ED",
          300: "#CFD7DF",
          400: "#B2BEC9",
          500: "#94A2AE",
        },
        sage: {
          100: "#EDF2EA",
          200: "#DCE6D6",
          300: "#C2D3B8",
          400: "#A9BFA5",
          500: "#8AA584",
          600: "#6C8766",
        },
        // The accent token is a plum-berry, not orange. The key keeps its
        // historical name so every existing class picks up the new hue.
        terracotta: {
          100: "#F7E9EF",
          200: "#EFD2DE",
          300: "#DFA9BE",
          400: "#C97F9D",
          500: "#AE5C7F",
          600: "#924866",
          700: "#75374F",
          800: "#5A2A3D",
        },
        ink: {
          50: "#F5F7F8",
          100: "#E8ECEE",
          200: "#CDD5D8",
          300: "#A7B2B6",
          400: "#5F6D72",
          500: "#48565A",
          600: "#364347",
          700: "#283336",
          800: "#1B2528",
          900: "#10181A",
        },
      },
      fontFamily: {
        display: ["var(--font-manrope)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      // Slightly larger type than Tailwind's defaults for comfortable
      // reading on low-end phones and in bright outdoor light.
      fontSize: {
        xs: ["0.8125rem", { lineHeight: "1.125rem" }],
        sm: ["0.9375rem", { lineHeight: "1.375rem" }],
        base: ["1.0625rem", { lineHeight: "1.625rem" }],
        lg: ["1.1875rem", { lineHeight: "1.75rem" }],
        xl: ["1.3125rem", { lineHeight: "1.8125rem" }],
        "2xl": ["1.5625rem", { lineHeight: "2rem" }],
        "3xl": ["1.9375rem", { lineHeight: "2.3125rem" }],
        "4xl": ["2.3125rem", { lineHeight: "2.625rem" }],
      },
      boxShadow: {
        card: "7px 7px 18px rgba(163,177,198,0.45), -6px -6px 16px rgba(255,255,255,0.95), inset 0 1px 0 rgba(255,255,255,0.95)",
        lift: "12px 14px 30px rgba(163,177,198,0.5), -8px -8px 22px rgba(255,255,255,0.98), inset 0 1px 0 rgba(255,255,255,0.95)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.45s ease-out both",
        shimmer: "shimmer 1.6s infinite",
      },
    },
  },
  plugins: [],
};

export default config;
