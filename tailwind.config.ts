/** @type {import('tailwindcss').Config} */
const paper = "#05070D";
const surface = "#0B1424";
const paper2 = "#A9C3E0";
const ink = "#E8F6FF";
const oxide = "#2EE6FF";
const cobalt = "#A99BFF";
const sage = "#67F5C6";
const gold = "#FFB454";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Tally House tokens
        background: paper,
        surface,
        paper2,
        text: ink,
        muted: "#8CA3BF",
        border: "#243B5A",
        primary: oxide,
        "on-primary": "#031018",
        accent: cobalt,
        sage,
        "sage-ink": "#67F5C6",
        gold,
        // Legacy aliases — all resolve to the paper / ink / oxide / cobalt system
        paper,
        "paper-2": paper2,
        ink,
        "ink-2": paper2,
        lime: sage,
        coral: oxide,
        blue: cobalt,
        yellow: gold,
        green: sage,
        sky: cobalt,
        brick: oxide,
        forest: sage,
        wire: "#243B5A",
        white: "#E8F6FF",
        void: { DEFAULT: paper, lattice: surface },
        ion: { primary: cobalt, secondary: oxide, plasma: ink },
      },
      fontFamily: {
        display: ["var(--font-display)", "Fraunces", "Georgia", "serif"],
        ui: ["var(--font-ui)", "Space Grotesk", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "IBM Plex Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        brutal: "4px 4px 0 #181511",
        "brutal-sm": "3px 3px 0 #181511",
        "brutal-lime": "4px 4px 0 #7A9070",
        "brutal-coral": "4px 4px 0 #B23A2A",
        "brutal-white": "4px 4px 0 #E4D8C4",
        "ion-glow": "4px 4px 0 #181511",
        "ion-glow-sm": "3px 3px 0 #181511",
        "ion-glow-purple": "4px 4px 0 #B23A2A",
      },
      borderRadius: {
        brutal: "2px",
        chamfer: "0px",
      },
    },
  },
  plugins: [],
};
