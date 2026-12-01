/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#0b1118",        // physi-surface
        "paper-2": "#101923",    // physi-surface-2
        ink: "#edf7f6",          // physi-text
        "ink-2": "#172330",      // physi-elevated
        lime: "#b8f345",         // physi-lime
        // coral is a FILL colour (buttons, cards) — never text on paper.
        coral: "#ff6b57",        // physi-red
        blue: "#55d6ff",         // physi-cyan
        yellow: "#ffc857",       // physi-amber
        // green/brick are TEXT colours — map to nearest dark token.
        green: "#b8f345",        // physi-lime
        // legacy aliases kept so existing pages keep working on dark shell
        sky: "#55d6ff",          // physi-cyan
        accent: "#ff6b57",       // physi-red
        brick: "#ff6b57",        // physi-red
        forest: "#b8f345",       // physi-lime
      },
      fontFamily: {
        display: ["var(--font-display)", "Arial Black", "system-ui", "sans-serif"],
        ui: ["var(--font-ui)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        brutal: "5px 5px 0 #0b0b0b",
        "brutal-sm": "3px 3px 0 #0b0b0b",
        "brutal-lime": "5px 5px 0 #b8f345",
        "brutal-coral": "5px 5px 0 #ff6b57",
        "brutal-white": "5px 5px 0 #172330",
      },
      borderRadius: {
        brutal: "2px",
      },
    },
  },
  plugins: [],
};
