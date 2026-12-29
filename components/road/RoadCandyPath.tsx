import { roadPath } from "@/lib/campus";

/**
 * RoadCandyPath — Server Component (no "use client").
 *
 * Bright brutalist "level map" backdrop for the Road door: a winding
 * candy trail across campus, in the paper/ink/lime identity. Node buttons
 * (rendered by RoadClient) are positioned by the same NODE_POSITIONS the
 * path is drawn through, so nodes always sit on the trail.
 *
 * Static SVG only — the only animated elements reuse the reduced-motion
 * gated rs-shimmer class from globals.css.
 */

const INK = "#0b0b0b";
const PAPER2 = "#e7ddc9";
const LIME = "#c6f135";
const CORAL = "#ff5a3c";
const CYAN = "#55d6ff";

export default function RoadCandyPath() {
  const d = roadPath();

  return (
    <div
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
      style={{ background: PAPER2 }}
    >
      <svg
        viewBox="0 0 100 1000"
        preserveAspectRatio="xMidYMid slice"
        style={{ minHeight: "100%", width: "100%", display: "block" }}
        role="img"
        aria-label="Winding campus trail with eight department stops"
      >
        <defs>
          <pattern id="rc-hatch" x="0" y="0" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <path d="M0 0 L6 6" stroke="rgba(11,11,11,0.08)" strokeWidth="1" />
          </pattern>
        </defs>

        {/* ground: paper with subtle hatch texture */}
        <rect x="0" y="0" width="100" height="1000" fill={PAPER2} />
        <rect x="0" y="620" width="100" height="380" fill="url(#rc-hatch)" />

        {/* distant hills, outlined brutalist style */}
        <path d="M0 620 Q20 585 40 620 T80 620 T100 620 V1000 H0 Z" fill={PAPER2} stroke={INK} strokeWidth="1.2" opacity="0.9" />
        <path d="M8 612 Q20 596 32 612" fill="none" stroke={INK} strokeWidth="0.8" opacity="0.35" />
        <path d="M64 614 Q76 598 90 614" fill="none" stroke={INK} strokeWidth="0.8" opacity="0.35" />

        {/* river crossing with bright wave marks */}
        <path d="M0 470 Q25 480 50 470 Q75 460 100 470 L100 512 Q75 502 50 512 Q25 522 0 512 Z" fill="#dff3fb" stroke={INK} strokeWidth="1.2" />
        <path d="M8 484 Q13 481 18 484 T28 484" fill="none" stroke={CYAN} strokeWidth="1.2" strokeLinecap="round" />
        <path d="M60 498 Q65 495 70 498 T80 498" fill="none" stroke={CYAN} strokeWidth="1.2" strokeLinecap="round" />
        <path d="M34 505 Q39 502 44 505" fill="none" stroke={CYAN} strokeWidth="1" strokeLinecap="round" opacity="0.7" />

        {/* main trail: ink outline, lime fill, dashed centre */}
        <path d={d} fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />
        <path d={d} fill="none" stroke={LIME} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
        <path d={d} fill="none" stroke={INK} strokeWidth="1.6" strokeDasharray="3 7" strokeLinecap="round" opacity="0.35" />

        {/* trail-side diamonds (chain-link motif) between stops */}
        {[
          { x: 32, y: 160 }, { x: 68, y: 260 }, { x: 86, y: 390 },
          { x: 32, y: 500 }, { x: 50, y: 620 }, { x: 86, y: 740 },
          { x: 32, y: 860 },
        ].map((s, i) => (
          <rect
            key={i}
            x={s.x - 1.8}
            y={s.y - 1.8}
            width="3.6"
            height="3.6"
            transform={`rotate(45 ${s.x} ${s.y})`}
            fill={i % 2 === 0 ? CORAL : LIME}
            stroke={INK}
            strokeWidth="0.9"
          />
        ))}

        {/* sparkles */}
        {[
          { x: 90, y: 120 }, { x: 8, y: 250 }, { x: 92, y: 440 },
          { x: 6, y: 640 }, { x: 94, y: 800 }, { x: 40, y: 960 },
        ].map((t, i) => (
          <path
            key={i}
            d={`M${t.x} ${t.y - 2.4} L${t.x + 0.8} ${t.y - 0.8} L${t.x + 2.4} ${t.y} L${t.x + 0.8} ${t.y + 0.8} L${t.x} ${t.y + 2.4} L${t.x - 0.8} ${t.y + 0.8} L${t.x - 2.4} ${t.y} L${t.x - 0.8} ${t.y - 0.8} Z`}
            fill={i % 2 === 0 ? INK : LIME}
            opacity="0.7"
          />
        ))}

        {/* brutalist lampposts */}
        {[
          { x: 20, y: 110 }, { x: 62, y: 230 }, { x: 94, y: 350 },
          { x: 62, y: 470 }, { x: 20, y: 590 }, { x: 94, y: 710 },
          { x: 62, y: 830 }, { x: 20, y: 950 },
        ].map((l, i) => (
          <g key={i} transform={`translate(${l.x},${l.y})`}>
            <rect x="-0.7" y="-12" width="1.4" height="12" fill={INK} />
            <circle cx="0" cy="-13.5" r="2.2" fill={LIME} stroke={INK} strokeWidth="0.9" />
          </g>
        ))}

        {/* round brutalist bushes */}
        {[
          { x: 6, y: 180 }, { x: 95, y: 300 }, { x: 5, y: 420 },
          { x: 95, y: 560 }, { x: 5, y: 740 }, { x: 95, y: 900 },
        ].map((t, i) => (
          <g key={i}>
            <circle cx={t.x} cy={t.y} r="6" fill={PAPER2} stroke={INK} strokeWidth="1.2" />
            <circle cx={t.x - 2} cy={t.y - 2} r="2.6" fill={LIME} opacity="0.55" />
          </g>
        ))}

        {/* start marker: GENESIS */}
        <g transform="translate(50,58)">
          <rect x="-13" y="-7" width="26" height="14" rx="2" fill={INK} />
          <text x="0" y="2.5" fontFamily="var(--font-mono), monospace" fontSize="5.5" fontWeight="700" fill={LIME} textAnchor="middle" letterSpacing="0.08em">
            GENESIS
          </text>
          <path d="M0 7 L0 14" stroke={INK} strokeWidth="1.4" />
        </g>

        {/* finish marker: NEXT BLOCK */}
        <g transform="translate(50,978)">
          <rect x="-15" y="-7" width="30" height="14" rx="2" fill={CORAL} stroke={INK} strokeWidth="1.4" />
          <text x="0" y="2.5" fontFamily="var(--font-mono), monospace" fontSize="5.5" fontWeight="700" fill={INK} textAnchor="middle" letterSpacing="0.06em">
            NEXT BLOCK
          </text>
        </g>

        {/* travelling shimmer dots (reduced-motion gated via globals.css) */}
        <circle cx="50" cy="200" r="2" fill={CORAL} opacity="0.75" className="rs-shimmer" />
        <circle cx="86" cy="320" r="1.6" fill={INK} opacity="0.45" className="rs-shimmer" style={{ animationDelay: "1.1s" }} />
      </svg>
    </div>
  );
}
