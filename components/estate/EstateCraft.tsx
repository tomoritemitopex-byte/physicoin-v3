"use client";

import { useEffect, useMemo, useState } from "react";
import type { Estate, EstateHouse } from "@/lib/domains/estate";

const TROLL_QUIPS = [
  "i live here. you live here. only one of us keeps the deeds.",
  "that house? it earned its roof. ask the people who were there.",
  "names fight. the ground doesn't care. i do the paperwork.",
  "the seal moves. nobody signs.",
  "a window lights when the road is loud. i just see it first.",
];

const DISPUTE_QUIPS = [
  "someone is fighting over a name again. amusing.",
  "two houses, one name. i'll be nearby when it settles.",
];

const ROOFS = ["#b8f345", "#ff6b57", "#55d6ff", "#ffc857"];
const KIND_LABEL: Record<string, string> = {
  hall: "hall",
  lecture_theatre: "lecture theatre",
  lab: "lab",
  clinic: "clinic",
  gate: "gate",
  field: "field",
  hostel: "hostel",
};

/**
 * House level, read from the ledger — never claimed:
 *   1  roofed      — verified school, rooms standing
 *   2  grown       — 3+ departments or 5+ events on the road
 *   3  landmark    — 6+ departments or 15+ events; raises a tower
 */
export function houseLevel(house: EstateHouse): 1 | 2 | 3 {
  if (house.departments.length >= 6 || house.event_count >= 15) return 3;
  if (house.departments.length >= 3 || house.event_count >= 5) return 2;
  return 1;
}

function House({ house, index }: { house: EstateHouse; index: number }) {
  const roof = ROOFS[index % ROOFS.length];
  const level = houseLevel(house);
  const lit = house.departments.filter((d) => d.event_count > 0).length;

  // Windows: front grid grows with the house; all lit state comes from real events.
  const windows = Array.from({ length: level === 1 ? 6 : 9 }, (_, i) => {
    const d = house.departments[i];
    return d ? d.event_count > 0 : false;
  });
  const towerLit = level === 3 && house.event_count > 0;

  const frontTop = level === 1 ? 70 : 46;
  const frontBottom = 158;
  const rows = level === 1 ? 2 : 3;

  return (
    <figure className="w-[232px] shrink-0">
      <svg
        viewBox="0 0 220 180"
        role="img"
        aria-label={`House of ${house.name}, level ${level}, ${house.departments.length} departments, ${lit} lit`}
        className="w-full"
      >
        <rect x="30" y="158" width="176" height="10" fill="#05070a" />
        {/* street stub: this house is on the estate road */}
        <line x1="110" y1="168" x2="110" y2="178" stroke="#2b4050" strokeWidth="3" strokeDasharray="4 4" />
        {level >= 3 && (
          <g>
            <rect x="158" y={frontTop - 18} width="30" height={frontBottom - frontTop + 18} fill="#0b1118" stroke="#2b4050" strokeWidth="2" />
            <polygon points={`152,${frontTop - 18} 173,${frontTop - 34} 194,${frontTop - 18}`} fill={roof} stroke="#05070a" strokeWidth="2" />
            <rect x="167" y={frontTop - 8} width="12" height="12" fill={towerLit ? "#ffc857" : "#172330"} stroke="#2b4050" strokeWidth="2" />
          </g>
        )}
        {level >= 2 && (
          <polygon points={`145,${frontTop} 90,20 35,${frontTop} 190,${frontTop - 16} 150,${frontTop + 2}`} fill={roof} stroke="#05070a" strokeWidth="2" />
        )}
        {level === 1 && (
          <polygon points={`145,${frontTop} 90,20 35,${frontTop} 190,${frontTop - 16} 150,${frontTop + 2}`} fill={roof} stroke="#05070a" strokeWidth="2" />
        )}
        <rect x="30" y={frontTop} width="120" height={frontBottom - frontTop} fill="#101923" stroke="#2b4050" strokeWidth="2" />
        {windows.map((isLit, i) => {
          const col = i % 3;
          const row = Math.floor(i / 3);
          const x = 44 + col * 36;
          const y = frontTop + 12 + row * 26;
          return (
            <rect key={i} x={x} y={y} width="22" height="18" fill={isLit ? "#ffc857" : "#172330"} stroke="#2b4050" strokeWidth="2" />
          );
        })}
        <rect x="76" y="126" width="28" height="32" fill="#05070a" stroke="#2b4050" strokeWidth="2" />
        <text x="16" y="176" fill="#edf7f6" fontSize="13" fontWeight="700" fontFamily="var(--font-ui), system-ui, sans-serif">
          {house.name.length > 22 ? `${house.name.slice(0, 21)}…` : house.name}
        </text>
      </svg>
      <figcaption className="mt-1 flex items-center justify-between font-mono text-[11px] text-ink/60">
        <span>
          {house.departments.length} rooms · {lit} lit · {house.event_count} events
        </span>
        <span className="rounded-brutal border-2 border-ink bg-lime px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-ink-2">
          lv {level}
        </span>
      </figcaption>
      <ul className="mt-2 space-y-1">
        {house.departments.slice(0, 6).map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-2 border-b border-[#2b4050]/50 pb-0.5 font-mono text-[11px]">
            <span className="truncate text-ink/85">{d.name}</span>
            <span className="shrink-0 text-ink/50">
              {d.years}yr{d.event_count > 0 ? " · ●" : ""}
            </span>
          </li>
        ))}
        {house.departments.length > 6 && (
          <li className="font-mono text-[11px] text-ink/50">+{house.departments.length - 6} more rooms</li>
        )}
        {house.departments.length === 0 && <li className="font-mono text-[11px] text-ink/50">no rooms yet</li>}
      </ul>
    </figure>
  );
}

function Lamppost({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 24 40" aria-hidden="true" className="h-10 w-6">
      <line x1="12" y1="38" x2="12" y2="14" stroke="#2b4050" strokeWidth="3" />
      <circle cx="12" cy="10" r="6" fill={lit ? "#ffc857" : "#172330"} stroke="#2b4050" strokeWidth="2" />
      <rect x="4" y="36" width="16" height="4" fill="#0b1118" stroke="#2b4050" strokeWidth="2" />
    </svg>
  );
}

function Troll({ disputes }: { disputes: number }) {
  const [quipIndex, setQuipIndex] = useState(0);
  const quips = disputes > 0 ? [...DISPUTE_QUIPS, ...TROLL_QUIPS] : TROLL_QUIPS;
  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setQuipIndex((n) => (n + 1) % quips.length), 7000);
    return () => clearInterval(t);
  }, [quips.length]);
  return (
    <div className="flex items-start gap-3 rounded-lg border-2 border-[#2b4050] bg-[#0b1118] p-3 shadow-brutal-sm">
      <svg viewBox="0 0 48 56" aria-hidden="true" className="h-14 w-12 shrink-0">
        <ellipse cx="26" cy="50" rx="16" ry="4" fill="#05070a" />
        <path d="M14 50 L14 30 Q14 12 26 12 Q38 12 38 30 L38 50 Z" fill="#101923" stroke="#2b4050" strokeWidth="2" />
        <path d="M18 26 Q26 4 34 26 L34 34 L18 34 Z" fill="#172330" stroke="#2b4050" strokeWidth="2" />
        <circle cx="22.5" cy="29" r="2" fill="#ffc857" />
        <circle cx="29.5" cy="29" r="2" fill="#ffc857" />
        <path d="M20 40 L32 40" stroke="#2b4050" strokeWidth="2" />
      </svg>
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink/50">the troll · keeps the deeds</p>
        <p className="mt-1 text-sm italic text-ink/80">“{quips[quipIndex]}”</p>
        {disputes > 0 && (
          <p className="mt-1 font-mono text-[11px] text-[#ff6b57]">{disputes} dispute{disputes === 1 ? "" : "s"} active</p>
        )}
      </div>
    </div>
  );
}

export default function EstateCraft({ estate, error }: { estate: Estate | null; error: string | null }) {
  const venueSigns = useMemo(() => estate?.venues.filter((v) => v.status === "verified").slice(0, 8) ?? [], [estate]);
  const summary = useMemo(() => {
    if (!estate) return null;
    const rooms = estate.houses.reduce((n, h) => n + h.departments.length, 0);
    const lit = estate.houses.reduce((n, h) => n + h.departments.filter((d) => d.event_count > 0).length, 0);
    const landmarks = estate.houses.filter((h) => houseLevel(h) === 3).length;
    return { houses: estate.houses.length, rooms, lit, landmarks };
  }, [estate]);

  return (
    <div className="border-[3px] border-[#2b4050] bg-[#101923] p-4 shadow-brutal sm:p-6">
      {error && (
        <p className="rounded-lg border-2 border-[#2b4050] bg-[#0b1118] p-4 text-sm text-ink/70">{error}</p>
      )}
      {!error && estate && (
        <>
          {summary && summary.houses > 0 && (
            <p className="kicker mb-6">
              {summary.houses} houses · {summary.rooms} rooms · {summary.lit} lit right now · {summary.landmarks} landmark{summary.landmarks === 1 ? "" : "s"}
            </p>
          )}
          {estate.houses.length === 0 && estate.foundations.length === 0 ? (
            <p className="p-4 text-sm text-ink/70">
              No houses stand yet. The first confirmed school will raise the first roof.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-x-8 gap-y-10">
                {estate.houses.map((h, i) => (
                  <House key={h.id} house={h} index={i} />
                ))}
                {estate.foundations.map((f) => (
                  <figure key={f.id} className="w-[232px] shrink-0">
                    <svg viewBox="0 0 220 180" role="img" aria-label={`Foundation of ${f.name}, not confirmed yet`} className="w-full opacity-70">
                      <rect x="30" y="140" width="120" height="18" fill="none" stroke="#2b4050" strokeWidth="2" strokeDasharray="7 5" />
                      <text x="16" y="176" fill="#a9bbc4" fontSize="13" fontWeight="700" fontFamily="var(--font-ui), system-ui, sans-serif">
                        {f.name.length > 24 ? `${f.name.slice(0, 23)}…` : f.name}
                      </text>
                    </svg>
                    <figcaption className="mt-1 font-mono text-[11px] text-ink/50">
                      ground not confirmed yet · {f.department_count} rooms waiting
                    </figcaption>
                  </figure>
                ))}
              </div>
              {/* the estate road: every house's stub meets this line */}
              <div className="mt-0 flex items-end justify-around border-t-[3px] border-dashed border-[#2b4050] pt-1">
                <Lamppost lit={(estate.venues.filter((v) => v.status === "verified").length ?? 0) > 0} />
                <Lamppost lit={estate.active_disputes === 0} />
                <Lamppost lit={summary?.landmarks ? summary.landmarks > 0 : false} />
              </div>
            </>
          )}

          {venueSigns.length > 0 && (
            <div className="mt-8 border-t-2 border-[#2b4050] pt-4">
              <p className="kicker">on the grounds</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {venueSigns.map((v) => (
                  <li
                    key={v.id}
                    className="rounded-brutal border-2 border-[#2b4050] bg-[#0b1118] px-3 py-1.5 font-mono text-[12px] text-ink/85 shadow-brutal-sm"
                  >
                    ⌂ {v.name}
                    <span className="ml-1.5 text-ink/45">{KIND_LABEL[v.kind] || v.kind}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-8 grid gap-4 border-t-2 border-[#2b4050] pt-4 md:grid-cols-2">
            <Troll disputes={estate.active_disputes} />
            <div className="rounded-lg border-2 border-[#2b4050] bg-[#0b1118] p-3 shadow-brutal-sm">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink/50">recent rulings · the seal</p>
              {estate.rulings.length === 0 ? (
                <p className="mt-2 text-sm italic text-ink/60">the seal has not moved yet.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {estate.rulings.map((r) => (
                    <li key={r.id} className="font-mono text-[11px] leading-5 text-ink/75">
                      <span className="mr-1.5 text-[#ffc857]">{r.seal}</span>
                      {r.target_label} — {r.note || r.action.replace(/_/g, " ")}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
