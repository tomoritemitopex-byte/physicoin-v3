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
  if (s === "verified") return "primary";
  if (s === "pending") return "secondary";
  if (s === "rejected" || s === "closed" || s === "error") return "muted";
  return "secondary";
}

export default function LiveRadar({ signals, round, onSelect }: RadarProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [rotating, setRotating] = useState(signals.length > 1);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reducedMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const signal = signals[index];
  const tone = statusTone(signal ? signal.status : "pending");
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
      className={`h-1.5 w-1.5 rounded-full transition ${i === index ? "bg-ion-primary" : "bg-wire"}`}
    />
  ));

  const handleClick = useCallback(() => {
    if (signal) onSelect(signal);
  }, [signal, onSelect]);

  return (
    <section
      aria-label="Live campus signals"
      className="mt-10 border-t border-wire pt-8"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="kicker text-ion-primary">Live campus signals</p>
          <h2 className="mt-1 font-display text-2xl tracking-tight text-plasma sm:text-3xl">What moved today.</h2>
        </div>
        {signals.length > 0 && (
          <p className="font-mono text-[11px] tabular-nums text-plasma/45">
            {index + 1} / {signals.length}
          </p>
        )}
      </div>

      {signals.length === 0 ? (
        <div role="status" aria-live="polite" className="border border-wire bg-void-lattice/60 p-8 text-center">
          <p className="font-display text-lg leading-snug text-plasma">Nothing has moved yet.</p>
          <p className="mt-2 text-sm leading-relaxed text-plasma/50">Be the first to post a venue change.</p>
          <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/app" className="ion-btn min-h-[44px]">
              Post a venue change →
            </Link>
            <Link href="/join" className="ion-btn ion-btn--secondary min-h-[44px]">
              Create a handle
            </Link>
          </div>
        </div>
      ) : (
        <div className={`relative border bg-void-lattice/60 p-5 sm:p-6 ${tone === "primary" ? "border-ion-primary/40" : "border-wire"}`}>
          <button
            type="button"
            onClick={prevIndex}
            aria-label="Previous signal"
            disabled={signals.length <= 1 || reducedMotion}
            className={`absolute left-3 top-1/2 -translate-y-1/2 border border-wire bg-void p-1.5 text-plasma/70 transition hover:border-ion-primary/40 hover:text-ion-primary disabled:cursor-not-allowed disabled:opacity-30 ${signals.length <= 1 || reducedMotion ? "pointer-events-none" : ""}`}
          >
            <span aria-hidden>‹</span>
            <span className="sr-only">Previous signal</span>
          </button>
          <button
            type="button"
            onClick={nextIndex}
            aria-label="Next signal"
            disabled={signals.length <= 1 || reducedMotion}
            className={`absolute right-3 top-1/2 -translate-y-1/2 border border-wire bg-void p-1.5 text-plasma/70 transition hover:border-ion-primary/40 hover:text-ion-primary disabled:cursor-not-allowed disabled:opacity-30 ${signals.length <= 1 || reducedMotion ? "pointer-events-none" : ""}`}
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
            className="cursor-pointer px-8 focus-visible:outline focus-visible:outline-1 focus-visible:outline-ion-primary"
          >
            <div className="mb-2 flex items-start justify-between gap-3">
              <div>
                <p className="break-words font-display text-lg text-plasma">{signal.venue}</p>
                <p className="mt-0.5 truncate font-mono text-[12px] text-plasma/50">{signal.title}</p>
              </div>
              <span
                className={`shrink-0 border px-2.5 py-1 font-mono text-[10px] ${
                  tone === "primary"
                    ? "border-ion-primary/50 bg-ion-primary/10 text-ion-primary"
                    : "border-ion-secondary/50 bg-ion-secondary/10 text-ion-secondary"
                }`}
              >
                {signal.status === "verified" ? "✓ verified" : "pending"}
              </span>
            </div>
            <p className="mt-1 font-mono text-[11px] tracking-[0.03em] text-plasma/40">
              {new Date(signal.event_date).toISOString().slice(0, 10)} · {String(signal.event_time).slice(0, 5)} ·{" "}
              {signal.severity ? String(signal.severity) : "advisory"}
            </p>
            <div className="mt-4">
              <div className="flex items-end justify-between gap-2">
                <span className="font-mono text-[10px] tracking-[0.06em] text-plasma/40">Weight</span>
                <span className="font-mono text-sm font-bold tabular-nums text-plasma">
                  {Number(signal.yes)}/{required}
                </span>
              </div>
              <div className="mt-2 h-1 overflow-hidden bg-wire">
                <div
                  className="h-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(0, Math.round((Number(signal.yes) / required) * 100)))}%`,
                    backgroundColor: quorum ? "#00F0FF" : "#7000FF",
                    boxShadow: quorum ? "0 0 10px rgba(0,240,255,0.5)" : "0 0 10px rgba(112,0,255,0.4)",
                  }}
                />
              </div>
              <p className="mt-2 font-mono text-[11px] text-plasma/50">
                {quorum ? "Quorum reached — weight meets requirement." : `${Math.max(0, required - Number(signal.yes))} weight for quorum`}
              </p>
            </div>
            <p className="mt-3 font-mono text-[10px] tracking-[0.05em] text-plasma/35">Tap to open in Feed</p>
          </div>

          {signals.length > 1 && (
            <p role="status" aria-live="polite" className="mt-4 text-center font-mono text-[10px] text-plasma/30">
              {rotating && !paused ? "Rotating every 6s — pause on hover" : "Paused — use prev/next"}
            </p>
          )}

          <div className="mt-5 flex flex-col items-center gap-2 sm:flex-row sm:justify-end">
            <p className="hidden font-mono text-[10px] text-plasma/30 sm:inline">Signal {index + 1} of {signals.length}</p>
            <div role="tablist" aria-label="Signal indicators" className="flex gap-1.5">
              {indicators}
            </div>
          </div>
        </div>
      )}

      {round && signals.length > 0 && (
        <div className="mt-6 border-l border-ion-primary/50 pl-4">
          <p className="kicker text-ion-primary">Current round</p>
          <p className="font-mono text-[12px] text-plasma/70">
            Round #{round.round} · bar {round.difficulty} · closes in{" "}
            {round.ends_in_secs != null ? Math.max(0, round.ends_in_secs) : "—"}s
          </p>
        </div>
      )}
    </section>
  );
}
