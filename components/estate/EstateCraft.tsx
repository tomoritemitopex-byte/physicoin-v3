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

function House({ house, index }: { house: EstateHouse; index: number }) {
  const roof = ROOFS[index % ROOFS.length];
  const lit = house.departments.filter((d) => d.event_count > 0).length;
  const windows = Array.from({ length: 6 }, (_, i) => {
    const d = house.departments[i];
    return d ? d.event_count > 0 : false;
  });
  return (
    <figure className="w-[232px] shrink-0">
      <svg viewBox="0 0 220 180" role="img" aria-label={`House of ${house.name}, ${house.departments.length} departments, ${lit} lit`} className="w-full">
        <rect x="30" y="158" width="176" height="10" fill="#05070a" />
        <polygon points="150,72 190,52 190,146 150,158" fill="#0b1118" stroke="#2b4050" strokeWidth="2" />
        <polygon points="145,70 90,20 35,70 190,52 150,72" fill={roof} stroke="#05070a" strokeWidth="2" />
        <rect x="30" y="70" width="120" height="88" fill="#101923" stroke="#2b4050" strokeWidth="2" />
        {windows.map((isLit, i) => {
          const col = i % 3;
          const row = Math.floor(i / 3);
          const x = 44 + col * 36;
          const y = 84 + row * 30;
          return (
            <rect
              key={i}
              x={x}
              y={y}
              width="22"
              height="20"
              fill={isLit ? "#ffc857" : "#172330"}
              stroke="#2b4050"
              strokeWidth="2"
            />
          );
        })}
        <rect x="76" y="126" width="28" height="32" fill="#05070a" stroke="#2b4050" strokeWidth="2" />
        <text x="16" y="176" fill="#edf7f6" fontSize="13" fontWeight="700" fontFamily="var(--font-ui), system-ui, sans-serif">
          {house.name.length > 24 ? `${house.name.slice(0, 23)}…` : house.name}
        </text>
      </svg>
      <figcaption className="mt-1 font-mono text-[11px] text-ink/60">
        {house.departments.length} rooms · {lit} lit · {house.event_count} events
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
  return (
    <div className="border-[3px] border-[#2b4050] bg-[#101923] p-4 shadow-brutal sm:p-6">
      {error && (
        <p className="rounded-lg border-2 border-[#2b4050] bg-[#0b1118] p-4 text-sm text-ink/70">{error}</p>
      )}
      {!error && estate && (
        <>
          {estate.houses.length === 0 && estate.foundations.length === 0 ? (
            <p className="p-4 text-sm text-ink/70">
              No houses stand yet. The first confirmed school will raise the first roof.
            </p>
          ) : (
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
