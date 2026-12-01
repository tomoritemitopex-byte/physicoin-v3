import { roadPath, BUILDINGS, NODE_POSITIONS } from "@/lib/campus";

/**
 * RoadStatic — Server Component (no "use client").
 *
 * Original layered SVG artwork rendered into the initial HTML, so
 * view-source contains the `<path d=...>` from roadPath() with no JS.
 *
 * Artwork layers (back to front):
 *   sky/ground (period-tinted) → distant hills → water → fields →
 *   secondary paths → fences → lamps → trees → 8 department buildings →
 *   main winding path (roadPath()) → animated shimmer/beacons.
 *
 * All interactivity lives in RoadClient.tsx.
 *
 * Africa/Lagos campus-time is computed server-side (Intl.DateTimeFormat,
 * timeZone "Africa/Lagos") and exposed as --physi-time on the wrapper plus
 * a data-time attribute so SVG classes reflect dawn / day / sunset / night.
 *
 * Dark PHYSI palette via server inline styles + CSS custom properties.
 * No SVG <animate> SMIL (not stopped by prefers-reduced-motion): all motion
 * is CSS keyframes, gated by the reduced-motion rule in globals.css.
 * Static fallback: solid fills remain readable without custom properties /
 * SVG filters; structure never depends on animation.
 */

type Period = "dawn" | "day" | "sunset" | "night";

/** Compute campus hour server-side in Africa/Lagos (UTC+1). No JS needed for initial paint. */
function lagosPeriod(): Period {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Lagos",
      hour12: false,
      hour: "numeric",
    }).format(new Date())
  );
  if (hour >= 5 && hour < 7) return "dawn";
  if (hour >= 7 && hour < 17) return "day";
  if (hour >= 17 && hour < 19) return "sunset";
  return "night";
}

/** Period-tinted PHYSI palette (server-computed, applied inline for SSR). */
function periodPalette(p: Period) {
  const base = {
    bg: "#05070a",
    surface: "#0b1118",
    surface2: "#101923",
    elevated: "#172330",
    border: "#2b4050",
    text: "#edf7f6",
    muted: "#a9bbc4",
    cyan: "#55d6ff",
    lime: "#b8f345",
    amber: "#ffc857",
    red: "#ff6b57",
  };
  switch (p) {
    case "dawn":
      return { ...base, sky: "#120a22", ground: "#06060e", road: "#1a1626", glow: base.red };
    case "day":
      return { ...base, sky: "#05070a", ground: "#0b1118", road: "#0e1520", glow: base.cyan };
    case "sunset":
      return { ...base, sky: "#221106", ground: "#060402", road: "#1a1008", glow: base.amber };
    case "night":
      return { ...base, sky: "#010308", ground: "#04050a", road: "#0a0c14", glow: base.lime };
  }
}

/** Simple original SVG marks per department (text/SVG, never emoji-as-users). */
function buildingMark(id: string) {
  switch (id) {
    case "anat": return (
      <path d="M-4 4 Q-2 -6 0 4 Q2 -6 4 4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    );
    case "phys": return (
      <path d="M-5 0 Q-2 -4 0 0 Q2 4 5 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    );
    case "biochem": return (
      <>
        <rect x="-4" y="-4" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M-4 -4 L0 -8 L4 -4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </>
    );
    case "mbbs": return (
      <>
        <rect x="-3" y="-5" width="6" height="10" fill="currentColor" />
        <rect x="-5" y="-3" width="10" height="6" fill="currentColor" />
      </>
    );
    case "pharm": return (
      <>
        <rect x="-4" y="-6" width="8" height="12" rx="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="-2" cy="-6" r="1.4" fill="currentColor" />
        <circle cx="2" cy="-6" r="1.4" fill="currentColor" />
      </>
    );
    case "commed": return (
      <>
        <rect x="-4" y="-6" width="8" height="10" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <rect x="-1.5" y="-6" width="3" height="3" fill="currentColor" />
        <rect x="-3" y="-1.5" width="3" height="3" fill="currentColor" />
      </>
    );
    case "nursing": return (
      <path d="M-4 0 L0 -5 L4 0 Q0 2 -4 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    );
    case "lab": return (
      <>
        <circle cx="0" cy="-2" r="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M0 -5 L0 1" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="0" cy="1" r="1.2" fill="currentColor" />
      </>
    );
    default: return <rect x="-3" y="-3" width="6" height="6" fill="currentColor" />;
  }
}

export default function RoadStatic() {
  const d = roadPath();
  const period = lagosPeriod();
  const p = periodPalette(period);

  const wrapperStyle: React.CSSProperties & Record<string, string> = {
    "--physi-time": period,
    background: p.bg,
    minHeight: "100vh",
    width: "100%",
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
      data-time={period}
      style={wrapperStyle}
    >
      <svg
        className="road-static__svg"
        viewBox="0 0 100 1000"
        preserveAspectRatio="xMidYMid slice"
        style={{ minHeight: "100vh", width: "100%", display: "block" }}
        role="img"
        aria-label="Campus road with department buildings"
      >
        <defs>
          {/* Roof texture: hatch pattern */}
          <pattern id="rs-roof-hatch" x="0" y="0" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill="none" />
            <path d="M0 0 L8 8 M0 8 L8 0" stroke="rgba(255,255,255,0.10)" strokeWidth="0.6" />
          </pattern>
          {/* Wall texture: subtle noise dots */}
          <pattern id="rs-wall-noise" x="0" y="0" width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="4" height="4" fill="none" />
            <circle cx="1" cy="1" r="0.5" fill="rgba(255,255,255,0.06)" />
            <circle cx="3" cy="3" r="0.4" fill="rgba(255,255,255,0.04)" />
          </pattern>
          {/* Water texture */}
          <pattern id="rs-water" x="0" y="0" width="12" height="6" patternUnits="userSpaceOnUse">
            <rect width="12" height="6" fill="none" />
            <path d="M0 3 Q3 1 6 3 T12 3" fill="none" stroke="rgba(85,214,255,0.25)" strokeWidth="0.8" strokeLinecap="round" />
          </pattern>
          {/* Glow filter (optional enhancement; solid fallback remains) */}
          <filter id="rs-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* ============ SKY / GROUND ============ */}
        <rect x="0" y="0" width="100" height="1000" fill={p.sky} className="rs-sky" />
        <rect x="0" y="620" width="100" height="380" fill={p.ground} className="rs-ground" />

        {/* ============ DISTANT SCENERY (hills) ============ */}
        <path
          d="M0 620 Q20 560 40 620 T80 620 T100 620 V1000 H0 Z"
          fill="#0f1724"
          opacity={0.5}
          className="rs-hills"
        />

        {/* ============ WATER (river crossing the road) ============ */}
        <path
          d="M0 470 Q25 480 50 470 Q75 460 100 470 L100 510 Q75 500 50 510 Q25 520 0 510 Z"
          fill="url(#rs-water)"
          className="rs-water"
        />
        <path d={d} fill="none" stroke={p.border} strokeWidth="2" opacity="0.35" className="rs-water-edge" />

        {/* ============ FIELDS ============ */}
        <rect x="0" y="620" width="40" height="180" fill="#0f1724" opacity="0.45" className="rs-field" />
        <rect x="60" y="620" width="40" height="180" fill="#0f1724" opacity="0.45" className="rs-field" />

        {/* ============ SECONDARY PATHS ============ */}
        <path d="M14 620 L14 980" fill="none" stroke={p.border} strokeWidth="1.2" strokeDasharray="2 3" opacity="0.5" className="rs-sec-path" />
        <path d="M86 620 L86 300" fill="none" stroke={p.border} strokeWidth="1.2" strokeDasharray="2 3" opacity="0.5" className="rs-sec-path" />
        <path d="M50 200 L50 60" fill="none" stroke={p.border} strokeWidth="1.2" strokeDasharray="2 3" opacity="0.5" className="rs-sec-path" />

        {/* ============ MAIN ROAD (winding path via roadPath()) ============ */}
        <path d={d} fill="none" stroke="#0c1e3a" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" className="rs-road-base" />
        <path d={d} fill="none" stroke="#ffffff" strokeWidth={19} strokeLinecap="round" strokeLinejoin="round" opacity="0.55" className="rs-road-ghost" />
        <path d={d} fill="none" stroke={p.glow} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity="0.8" filter="url(#rs-glow)" className="rs-road-core" />

        {/* ============ FENCES along main road ============ */}
        {[
          { x: 14, y: 160 }, { x: 50, y: 260 }, { x: 86, y: 360 },
          { x: 50, y: 500 }, { x: 14, y: 620 }, { x: 86, y: 740 },
          { x: 50, y: 860 }, { x: 14, y: 960 },
        ].map((f, i) => (
          <path
            key={i}
            d={`M${f.x - 1.5} ${f.y - 6} L${f.x + 1.5} ${f.y - 6} M${f.x - 1.5} ${f.y - 2} L${f.x + 1.5} ${f.y - 2} M${f.x} ${f.y - 6} L${f.x} ${f.y + 2}`}
            fill="none"
            stroke={p.muted}
            strokeWidth="0.9"
            opacity="0.5"
            className="rs-fence"
          />
        ))}

        {/* ============ LAMPS along main road ============ */}
        {[
          { x: 14, y: 100 }, { x: 50, y: 220 }, { x: 86, y: 340 },
          { x: 50, y: 460 }, { x: 14, y: 580 }, { x: 86, y: 700 },
          { x: 50, y: 820 }, { x: 14, y: 940 },
        ].map((l, i) => (
          <g key={i} transform={`translate(${l.x},${l.y})`} className={`rs-lamp ${period === "night" ? "rs-lamp" : ""}`}>
            <rect x="-0.6" y="-10" width="1.2" height="10" fill={p.muted} opacity="0.6" />
            <circle cx="0" cy="-11" r="1.8" fill={p.glow} opacity={period === "night" ? 0.9 : 0.35} className={`rs-lamp-glow ${period === "night" ? "rs-lamp" : ""}`} />
          </g>
        ))}

        {/* ============ SIGNS (small roadside markers) ============ */}
        {[
          { x: 30, y: 140, label: "N" },
          { x: 70, y: 380, label: "E" },
          { x: 30, y: 520, label: "S" },
          { x: 70, y: 760, label: "W" },
        ].map((s, i) => (
          <g key={i} transform={`translate(${s.x},${s.y})`} className="rs-sign">
            <rect x="-2.5" y="-5" width="5" height="10" rx="1" fill={p.surface2} stroke={p.border} strokeWidth="0.8" />
            <text x="0" y="2" fontFamily="var(--font-mono), monospace" fontSize="5" fontWeight="700" fill={p.text} textAnchor="middle" letter-spacing="0">
              {s.label}
            </text>
          </g>
        ))}

        {/* ============ TREES ============ */}
        {[
          { x: 6, y: 580 }, { x: 94, y: 500 }, { x: 6, y: 300 }, { x: 94, y: 80 },
          { x: 6, y: 880 }, { x: 94, y: 860 },
        ].map((t, i) => (
          <g key={i} transform={`translate(${t.x},${t.y})`} className="rs-tree">
            <rect x="-1" y="-14" width="2" height="14" fill={p.muted} opacity="0.7" />
            <circle cx="0" cy="-17" r="7" fill="#0b1118" opacity="0.85" />
            <circle cx="-2" cy="-19" r="3" fill="#172330" opacity="0.9" />
            <circle cx="2" cy="-15" r="3" fill="#172330" opacity="0.9" />
          </g>
        ))}

        {/* ============ 8 DEPARTMENT BUILDINGS ============ */}
        {BUILDINGS.map((b) => {
          const pos = NODE_POSITIONS[b.id];
          if (!pos) return null;
          const bx = pos.x;
          const by = pos.y;
          const bw = 13;
          const bh = 16;
          return (
            <g key={b.id} transform={`translate(${bx},${by})`} className={`rs-building rs-building-${b.id}`}>
              {/* wall */}
              <rect
                x={-bw / 2} y={-bh / 2} width={bw} height={bh} rx="1"
                fill={p.surface}
                stroke={p.border}
                strokeWidth="0.9"
                className="rs-wall"
              />
              <rect
                x={-bw / 2 + 1} y={-bh / 2 + 1} width={bw - 2} height={bh - 2}
                fill="url(#rs-wall-noise)"
                stroke="none"
                pointerEvents="none"
              />
              {/* roof */}
              <polygon
                points={`${-bw / 2 - 2},${-bh / 2} 0,${-bh / 2 - 6} ${bw / 2 + 2},${-bh / 2}`}
                fill="url(#rs-roof-hatch)"
                stroke={p.border}
                strokeWidth="0.9"
                className="rs-roof"
              />
              {/* door */}
              <rect x={-1.5} y={bh / 2 - 5} width="3" height="5" fill={p.border} opacity="0.9" className="rs-door" />
              {/* window */}
              <rect x={-3.5} y={-bh / 2 + 2} width="2.5" height="2.5" rx="0.4" fill={p.cyan} opacity="0.5" className="rs-window" />
              <rect x={1} y={-bh / 2 + 2} width="2.5" height="2.5" rx="0.4" fill={p.cyan} opacity="0.3" className="rs-window" />
              {/* department mark */}
              <g transform={`translate(0,${-bh / 2 - 9}) scale(0.85)`} className="rs-mark">
                {buildingMark(b.id)}
              </g>
              {/* label */}
              <text
                x="0" y={bh / 2 + 9}
                fontFamily="var(--font-mono), monospace"
                fontSize="5.5"
                fontWeight="700"
                letter-spacing="0.06em"
                fill={p.text}
                textAnchor="middle"
                className="rs-label"
              >
                {b.code}
              </text>
            </g>
          );
        })}

        {/* ============ BUILDING BEACONS (CSS-animated, gated by reduced-motion) ============ */}
        {/* Lit server-side; RoadClient toggles actual waiting/confirmed state via overlay. Here we draw the beacon marks. */}
        {BUILDINGS.map((b) => {
          const pos = NODE_POSITIONS[b.id];
          if (!pos) return null;
          return (
            <circle
              key={b.id}
              cx={pos.x}
              cy={pos.y - 12}
              r="2.2"
              fill={p.glow}
              opacity="0.5"
              className="rs-beacon"
              aria-hidden="true"
            />
          );
        })}

        {/* ============ ROAD SHIMMER (CSS-animated, replaces SMIL <animate>) ============ */}
        <circle cx="50" cy="200" r="2.2" fill={p.cyan} opacity="0.6" className="rs-shimmer" />
        <circle cx="86" cy="320" r="1.8" fill={p.cyan} opacity="0.5" className="rs-shimmer" style={{ animationDelay: "1.1s" }} />
      </svg>
    </div>
  );
}
