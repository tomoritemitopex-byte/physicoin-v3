"use client";
import { useEffect, useRef, useState } from "react";
import { BUILDINGS, NODE_POSITIONS } from "@/lib/campus";

/**
 * CampusCanvas — optional illustrated layer beneath/around Road.
 * Same dark PHYSI palette; reduced-motion off; static fallback.
 *
 * Low-power static fallback: detect low-power devices via
 * navigator.deviceMemory / hardwareConcurrency / screen size and render the
 * static illustrated Road without a canvas loop. Canvas draws once (no
 * requestAnimationFrame loop); cancelled on unmount. If a loop were ever added,
 * it would be gated behind reduced-motion + device-capability checks.
 */

type Period = "dawn" | "day" | "sunset" | "night";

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

function periodColors(p: Period) {
  switch (p) {
    case "dawn": return { sky: "#120a22", ground: "#06060e", road: "#1a1626", glow: "#ff6b57" };
    case "day": return { sky: "#05070a", ground: "#0b1118", road: "#0e1520", glow: "#55d6ff" };
    case "sunset": return { sky: "#221106", ground: "#060402", road: "#1a1008", glow: "#ffc857" };
    case "night": return { sky: "#010308", ground: "#04050a", road: "#0a0c14", glow: "#b8f345" };
  }
}

function isLowPower(): boolean {
  try {
    const mem = (navigator as any).deviceMemory;
    const cores = (navigator as any).hardwareConcurrency;
    const w = screen.width || 0;
    const h = screen.height || 0;
    if (mem != null && mem <= 2) return true;
    if (cores != null && cores <= 2) return true;
    if (w <= 414 && h <= 896) return true;
    return false;
  } catch {
    return false;
  }
}

export default function CampusCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [period, setPeriod] = useState<Period>("day");
  const [lowPower, setLowPower] = useState(false);

  useEffect(() => {
    setPeriod(lagosPeriod());
    setLowPower(isLowPower());
  }, []);

  const { sky, ground, road, glow } = periodColors(period);

  // Low-power static fallback: no canvas element, no loop.
  if (lowPower) {
    return (
      <div
        className="w-full rounded-3xl border border-[3px] border-ink bg-paper-2 shadow-brutal"
        style={{ minHeight: "60vh", background: sky }}
        aria-label="Campus road (static illustrated fallback, low-power device)"
      >
        <p className="p-4 font-mono text-[11px] text-ink/60 text-center">
          Static campus illustration — low-power mode (no animation loop).
        </p>
      </div>
    );
  }

  // Full canvas: draw once, no requestAnimationFrame loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    // Sky
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, sky);
    grad.addColorStop(1, ground);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Ground
    ctx.fillStyle = ground;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    // Road backbone (from roadPath geometry, normalized to canvas)
    ctx.strokeStyle = road;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    const pts = BUILDINGS.map((b) => NODE_POSITIONS[b.id]).filter(Boolean) as { x: number; y: number }[];
    pts.sort((a, b) => a.y - b.y);
    if (pts.length) {
      ctx.moveTo(pts[0].x, (pts[0].y / 1000) * h);
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const cur = pts[i];
        const cpx = (prev.x + cur.x) / 2;
        ctx.bezierCurveTo(cpx, (prev.y / 1000) * h, cpx, (cur.y / 1000) * h, cur.x, (cur.y / 1000) * h);
      }
    }
    ctx.stroke();

    // Buildings
    for (const b of BUILDINGS) {
      const pos = NODE_POSITIONS[b.id];
      if (!pos) continue;
      const x = (pos.x / 100) * w;
      const y = (pos.y / 1000) * h;
      const bw = 13, bh = 16;
      // wall
      ctx.fillStyle = "#0b1118";
      ctx.strokeStyle = "#2b4050";
      ctx.lineWidth = 1;
      ctx.strokeRect(x - bw / 2, y - bh / 2, bw, bh);
      ctx.fillRect(x - bw / 2, y - bh / 2, bw, bh);
      // roof
      ctx.fillStyle = "#172330";
      ctx.beginPath();
      ctx.moveTo(x - bw / 2 - 2, y - bh / 2);
      ctx.lineTo(x, y - bh / 2 - 6);
      ctx.lineTo(x + bw / 2 + 2, y - bh / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // department code label
      ctx.fillStyle = "#edf7f6";
      ctx.font = "700 11px var(--font-mono), monospace";
      ctx.textAlign = "center";
      ctx.fillText(b.code, x, y + bh / 2 + 10);
      // glow
      ctx.fillStyle = glow;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(x, y - 14, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // No requestAnimationFrame loop — draws once.
  }, [sky, ground, road, glow]);

  return (
    <canvas
      ref={canvasRef}
      width={800}
      height={600}
      className="w-full rounded-3xl shadow-lg"
      style={{ minHeight: "60vh", background: sky }}
      aria-label="Campus city — HTML5 Canvas, draws once, no continuous loop"
    />
  );
}
