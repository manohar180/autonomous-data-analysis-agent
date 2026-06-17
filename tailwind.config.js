/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-display)", "ui-sans-serif", "system-ui"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        surface: {
          DEFAULT: "#ffffff",
          dark: "#0a0a12",
        },
        card: {
          DEFAULT: "rgba(255,255,255,0.7)",
          dark: "rgba(16,16,28,0.65)",
        },
        accent: {
          DEFAULT: "#6366f1", // Indigo
          glow: "#818cf8",
          light: "#a5b4fc",
          muted: "#4f46e5",
        },
        mint: {
          DEFAULT: "#10b981",
          glow: "#34d399",
        },
        coral: {
          DEFAULT: "#f43f5e",
          glow: "#fb7185",
        },
        amber: {
          DEFAULT: "#f59e0b",
          glow: "#fbbf24",
        },
        slate: {
          850: "#172033",
          950: "#0a0a12",
        },
      },
      spacing: {
        4.5: "1.125rem",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(99,102,241,0.12), 0 8px 30px -8px rgba(99,102,241,0.25)",
        "glow-lg": "0 0 50px -12px rgba(99,102,241,0.45)",
        "glow-mint": "0 0 24px -6px rgba(16,185,129,0.40)",
        "glow-coral": "0 0 24px -6px rgba(244,63,94,0.40)",
        "soft": "0 1px 3px rgba(0,0,0,0.06), 0 8px 24px -12px rgba(0,0,0,0.08)",
        "soft-lg": "0 2px 6px rgba(0,0,0,0.04), 0 16px 40px -16px rgba(0,0,0,0.12)",
        "inner-glow": "inset 0 1px 0 0 rgba(255,255,255,0.06)",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          "0%": { opacity: "0", transform: "scale(0.95)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "slide-in-left": {
          "0%": { opacity: "0", transform: "translateX(-20px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        "slide-in-right": {
          "0%": { opacity: "0", transform: "translateX(20px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-468px 0" },
          "100%": { backgroundPosition: "468px 0" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        "glow-pulse": {
          "0%, 100%": { opacity: "0.5", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.04)" },
        },
        "gradient-x": {
          "0%, 100%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
        },
        "mesh-1": {
          "0%, 100%": { transform: "translate(0,0) scale(1)" },
          "33%": { transform: "translate(6%,4%) scale(1.1)" },
          "66%": { transform: "translate(-4%,3%) scale(0.96)" },
        },
        "mesh-2": {
          "0%, 100%": { transform: "translate(0,0) scale(1)" },
          "33%": { transform: "translate(-5%,-4%) scale(1.06)" },
          "66%": { transform: "translate(3%,-6%) scale(1.08)" },
        },
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.2" },
        },
        "spin-slow": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "border-flow": {
          "0%, 100%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.5s ease-out both",
        "fade-up": "fade-up 0.5s cubic-bezier(0.22,1,0.36,1) both",
        "scale-in": "scale-in 0.4s cubic-bezier(0.22,1,0.36,1) both",
        "slide-in-left": "slide-in-left 0.5s cubic-bezier(0.22,1,0.36,1) both",
        "slide-in-right": "slide-in-right 0.5s cubic-bezier(0.22,1,0.36,1) both",
        shimmer: "shimmer 1.6s linear infinite",
        float: "float 6s ease-in-out infinite",
        "float-slow": "float 9s ease-in-out infinite",
        "glow-pulse": "glow-pulse 3.5s ease-in-out infinite",
        "gradient-x": "gradient-x 6s ease infinite",
        "mesh-1": "mesh-1 20s ease-in-out infinite",
        "mesh-2": "mesh-2 24s ease-in-out infinite",
        blink: "blink 1.4s ease-in-out infinite",
        "spin-slow": "spin-slow 12s linear infinite",
        "border-flow": "border-flow 4s ease infinite",
      },
    },
  },
  plugins: [],
};
