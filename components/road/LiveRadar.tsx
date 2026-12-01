"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";

export type Signal = {
  id: string;
  title: string;
  venue: string;
  event_date: string;
  event_time: string;
  status: string;
  severity?: string;
  scope_type: string;
  scope_value?: string | null;
  yes: number;
  no: number;
  required: number;
  created_at?: string;
};

export type RadarProps = {
  signals: Signal[];
  round: any;
  onSelect: (signal: Signal) => void;
};

const ROTATION_MS = 6000;

function statusTone(status: string) {
  const s = String(status || "").toLowerCase();
  if (s === "verified") return "lime";
  if (s === "pending") return "amber";
  if (s === "rejected" || s === "closed" || s === "error") return "red";
  return "amber";
}

function toneProps(tone: string) {
  switch (tone) {
    case "lime":
      return {
        bg: "bg-lime",
        text: "text-[#05070a]",
        border: "border-ink",
        pill: "bg-[#05070a] text-lime border-ink",
        dot: "bg-lime",
      };
    case "amber":
      return {
        bg: "bg-[#172330]",
        text: "text-[#edf7f6]",
        border: "border-[#2b4050]",
        pill: "bg-[#ffc857] text-[#05070a] border-ink",
        dot: "bg-[#ffc857]",
      };
    case "red":
      return {
        bg: "bg-[#172330]",
        text: "text-[#edf7f6]",
        border: "border-[#2b4050]",
        pill: "bg-[#ff6b57] text-[#05070a] border-ink",
        dot: "bg-[#ff6b57]",
      };
    default:
      return toneProps("amber");
  }
}

export default function LiveRadar({ signals, round, onSelect }: RadarProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [rotating, setRotating] = useState(signals.length > 1);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reducedMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const signal = signals[index];
  const tone = statusTone(signal ? signal.status : "pending");
  const tp = toneProps(tone);
  const quorum = signal ? Number(signal.yes) >= Number(signal.required) : false;
  const required = Math.max(1, Number(signal?.required ?? 0) || 1);

  const nextIndex = useCallback(() => {
    if (signals.length <= 1) return;
    setIndex((i) => (i + 1) % signals.length);
  }, [signals.length]);

  const prevIndex = useCallback(() => {
    if (signals.length <= 1) return;
    setIndex((i) => (i - 1 + signals.length) % signals.length);
  }, [signals.length]);

  // Rotation: only when more than one real signal, not reduced motion, not paused.
  useEffect(() => {
    if (signals.length <= 1 || reducedMotion || paused) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setRotating(false);
      return;
    }
    setRotating(true);
    timerRef.current = setInterval(nextIndex, ROTATION_MS);
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [signals.length, reducedMotion, paused, nextIndex]);

  // Pause on hover / focus of the card region.
  const onMouseEnter = useCallback(() => setPaused(true), []);
  const onMouseLeave = useCallback(() => setPaused(false), []);
  const onFocus = useCallback(() => setPaused(true), []);
  const onBlur = useCallback(() => setPaused(false), []);

  const indicators = signals.map((_, i) => (
    <button
      key={i}
      type="button"
      onClick={() => setIndex(i)}
      aria-label={`Show signal ${i + 1} of ${signals.length}`}
      aria-current={i === index ? "true" : undefined}
      className={`h-1.5 w-1.5 rounded-full transition ${
        i === index ? "bg-[#55d6ff]" : "bg-[#2b4050]/60"
      }`}
    />
  ));

  const handleClick = useCallback(() => {
    if (signal) onSelect(signal);
  }, [signal, onSelect]);

  return (
    <section
      aria-label="Live campus signals"
      className="mt-10 border-t-[3px] border-[#2b4050] pt-8"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <p className="kicker text-[#a9bbc4]">live campus signals</p>
          <h2 className="font-display text-xl sm:text-2xl">WHAT MOVED TODAY.</h2>
        </div>
        {signals.length > 0 && (
          <p className="font-mono text-[11px] text-[#a9bbc4]">
            {index + 1} of {signals.length}
          </p>
        )}
      </div>

      {/* Empty state — honest, no invented signals, confidence, or decay. */}
      {signals.length === 0 ? (
        <div role="status" aria-live="polite" className={`slip p-8 text-center ${tp.bg} ${tp.text} ${tp.border}`}>
          <p className="font-display text-lg leading-snug">Nothing has moved yet.</p>
          <p className="mt-2 text-sm leading-6 text-[#a9bbc4]/90">
            Be the first to post a venue change.
          </p>
          <div className="mt-5 flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/app" className="brutal-btn">
              Post a venue change →
            </Link>
            <Link href="/join" className="brutal-btn brutal-btn--ink">
              Create a handle
            </Link>
          </div>
        </div>
      ) : (
        <div className={`relative ${tp.bg} ${tp.text} ${tp.border} p-5 sm:p-6`}>
          <button
            type="button"
            onClick={prevIndex}
            aria-label="Previous signal"
            disabled={signals.length <= 1 || reducedMotion}
            className={`absolute left-3 top-1/2 -translate-y-1/2 rounded p-1.5 border border-[#2b4050] bg-[#0b1118] text-[#edf7f6] hover:bg-[#101923] focus-visible:outline-[3px] focus-visible:outline-[#55d6ff] focus-visible:outline-offset-2 transition disabled:opacity-40 disabled:cursor-not-allowed ${signals.length <= 1 || reducedMotion ? "pointer-events-none" : ""}`}
          >
            <span aria-hidden>‹</span>
            <span className="sr-only">Previous signal</span>
          </button>
          <button
            type="button"
            onClick={nextIndex}
            aria-label="Next signal"
            disabled={signals.length <= 1 || reducedMotion}
            className={`absolute right-3 top-1/2 -translate-y-1/2 rounded p-1.5 border border-[#2b4050] bg-[#0b1118] text-[#edf7f6] hover:bg-[#101923] focus-visible:outline-[3px] focus-visible:outline-[#55d6ff] focus-visible:outline-offset-2 transition disabled:opacity-40 disabled:cursor-not-allowed ${signals.length <= 1 || reducedMotion ? "pointer-events-none" : ""}`}
          >
            <span aria-hidden>›</span>
            <span className="sr-only">Next signal</span>
          </button>

          <div
            role="tabpanel"
            aria-label={`Signal ${index + 1} of ${signals.length}: ${signal.venue}`}
            tabIndex={0}
            onClick={handleClick}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleClick();
              }
            }}
            className="focus-visible:outline-[3px] focus-visible:outline-[#55d6ff] focus-visible:outline-offset-2 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <p className="font-display text-lg break-words">{signal.venue}</p>
                <p className="mt-0.5 truncate font-mono text-[12px] font-bold text-[#a9bbc4]">{signal.title}</p>
              </div>
              <span className={`shrink-0 border-[3px] px-2 py-0.5 font-mono text-[10px] font-black uppercase ${tp.pill}`}>
                {signal.status === "verified" ? "✓ verified" : "pending"}
              </span>
            </div>
            <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#a9bbc4]">
              {new Date(signal.event_date).toISOString().slice(0, 10)} · {String(signal.event_time).slice(0, 5)} ·{" "}
              {signal.severity ? String(signal.severity) : "advisory"}
            </p>
            <div className="mt-4">
              <div className="flex items-end justify-between gap-2">
                <span className="kicker text-[#a9bbc4]">weight</span>
                <span className="font-mono text-sm font-bold tabular-nums text-[#edf7f6]">
                  {Number(signal.yes)}/{required}
                </span>
              </div>
              <div className="mt-2 h-4 border-[3px] border-[#2b4050] bg-[#0b1118] overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${Math.min(100, Math.max(0, Math.round((Number(signal.yes) / required) * 100)))}%`,
                    backgroundColor: quorum ? "#b8f345" : "#55d6ff",
                  }}
                />
              </div>
              <p className="mt-2 font-mono text-[11px] font-bold uppercase tracking-[0.06em]">
                {quorum
                  ? "✓ quorum reached — weight meets requirement"
                  : `${Math.max(0, required - Number(signal.yes))} weight for quorum`}
              </p>
            </div>
            <p className="mt-3 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#a9bbc4]">
              Tap to open in Feed
            </p>
          </div>

          {/* Rotation status announced politely. */}
          {signals.length > 1 && (
            <p
              role="status"
              aria-live="polite"
              className="mt-4 font-mono text-[10px] text-[#a9bbc4]/70"
            >
              {rotating && !paused ? "Rotating every 6s — pause on hover" : "Paused — use prev/next"}
            </p>
          )}

          <div className="mt-5 flex flex-col sm:flex-row items-center gap-2 sm:justify-end">
            <p className="hidden sm:inline font-mono text-[10px] text-[#a9bbc4]/70">Signal {index + 1} of {signals.length}</p>
            <div role="tablist" aria-label="Signal indicators" className="flex gap-1.5">
              {indicators}
            </div>
          </div>
        </div>
      )}

      {/* Round context — real currentRound data only. Adjacent live context, no invented counts. */}
      {round && signals.length > 0 && (
        <div className="mt-6 border-l-3 border-[#55d6ff] pl-4">
          <p className="kicker text-[#55d6ff]">current round</p>
          <p className="font-mono text-[12px] font-bold text-[#edf7f6]">
            Round #{round.round} · bar {round.difficulty} · closes in{" "}
            {round.ends_in_secs != null ? Math.max(0, round.ends_in_secs) : "—"}s
          </p>
        </div>
      )}
    </section>
  );
}
