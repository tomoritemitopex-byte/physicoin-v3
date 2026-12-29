/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // --- ION-LOGIC CORE (New Design System) ---
        void: {
          DEFAULT: "#020408",
          lattice: "#0D1117",
        },
        ion: {
          primary: "#00F0FF",   // Electric Cobalt
          secondary: "#7000FF", // Ultraviolet
          plasma: "#E6EDF3",    // High-luminance readout
        },
        wire: "#1B2635",        // Structural connectivity

        // --- LEGACY ALIASES remapped onto the Ion-Logic palette ---
        // Every legacy page inherits the cold surface + two-ion language.
        paper: "#0b1118",
        "paper-2": "#101923",
        ink: "#edf7f6",
        "ink-2": "#172330",
        lime: "#00F0FF",   // was #b8f345 → ion primary
        coral: "#7000FF",  // was #ff6b57 → ion secondary
        blue: "#00F0FF",   // was #55d6ff → ion primary
        yellow: "#00F0FF", // was #ffc857 → ion primary
        green: "#00F0FF",  // was #b8f345 → ion primary
        sky: "#00F0FF",    // was #55d6ff → ion primary
        accent: "#7000FF", // was #ff6b57 → ion secondary
        brick: "#7000FF",  // was #ff6b57 → ion secondary
        forest: "#00F0FF", // was #b8f345 → ion primary
      },
      fontFamily: {
        display: ["var(--font-display)", "Archivo Black", "system-ui", "sans-serif"],
        ui: ["var(--font-ui)", "Space Grotesk", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "Space Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        // --- ION-LOGIC SHADOWS ---
        "ion-glow": "0 0 15px rgba(0, 240, 255, 0.3)",
        "ion-glow-sm": "0 0 8px rgba(0, 240, 255, 0.2)",
        "ion-glow-purple": "0 0 15px rgba(112, 0, 255, 0.3)",
        
        // Legacy brutal shadows
        brutal: "5px 5px 0 #0b0b0b",
        "brutal-sm": "3px 3px 0 #0b0b0b",
        "brutal-lime": "5px 5px 0 #b8f345",
        "brutal-coral": "5px 5px 0 #ff6b57",
        "brutal-white": "5px 5px 0 #172330",
      },
      borderRadius: {
        brutal: "2px",
        // --- ION-LOGIC GEOMETRY ---
        chamfer: "0px", // We will implement true chamfer via clip-path in components
      },
    },
  },
  plugins: [],
};
