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
};

const ROTATION_MS = 6000;

export default function LiveRadar({ signals, round }: RadarProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reducedMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const signal = signals[index];
  const required = Math.max(1, Number(signal?.required ?? 0) || 1);
  const quorum = signal ? Number(signal.yes) >= required : false;

  const nextIndex = useCallback(() => {
    if (signals.length <= 1) return;
    setIndex((i) => (i + 1) % signals.length);
  }, [signals.length]);

  useEffect(() => {
    if (signals.length <= 1 || reducedMotion || paused) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    timerRef.current = setInterval(nextIndex, ROTATION_MS);
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [signals.length, reducedMotion, paused, nextIndex]);

  return (
    <section
      aria-label="Live campus signals"
      className="border-t border-white/10 py-9"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="kicker stage-kicker">LIVE CAMPUS SIGNALS</p>
          <h2 className="mt-1.5 font-display text-[30px] font-bold leading-none text-ink sm:text-[36px]">WHAT MOVED TODAY.</h2>
        </div>
        {signals.length > 0 && (
          <p className="font-mono text-[10px] tabular-nums text-paper2/60">
            {index + 1} / {signals.length}
          </p>
        )}
      </div>

      {signals.length === 0 ? (
        <div role="status" aria-live="polite" className="tally-card-flat p-8 text-center">
          <p className="font-display text-[24px] font-bold leading-none text-ink">NOTHING HAS MOVED YET.</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">Be the first to post a venue change.</p>
          <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/app" className="tally-btn">
              OPEN FEED →
            </Link>
            <Link href="/join" className="tally-btn tally-btn-secondary">
              CREATE A HANDLE
            </Link>
          </div>
        </div>
      ) : (
        <div className="tally-card p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="break-words font-display text-[22px] font-bold leading-none text-ink">{signal.title}</p>
              <p className="mt-1 font-mono text-[10px] text-muted">
                {signal.venue} · {String(signal.event_date).slice(0, 10)} · {String(signal.event_time).slice(0, 5)}
              </p>
            </div>
            <span className={`tally-tag shrink-0 ${signal.status === "verified" ? "tally-tag-sage" : "tally-tag-oxide"}`}>
              {signal.status === "verified" ? "✓ VERIFIED" : "PENDING"}
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between font-mono text-[9px] text-muted">
              <span>WEIGHT</span>
              <span className="font-semibold text-ink">
                {Number(signal.yes)} / {required}
              </span>
            </div>
            <div className="mt-2 h-2.5 border border-ink bg-paper2 p-[1px]">
              <div
                className="h-full bg-accent"
                style={{ width: `${Math.min(100, Math.max(0, Math.round((Number(signal.yes) / required) * 100)))}%` }}
              />
            </div>
            <p className="mt-2 font-mono text-[9px] text-muted">
              {quorum ? "Quorum reached — weight meets requirement." : `${Math.max(0, required - Number(signal.yes))} weight for quorum`}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {signals.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setIndex((i) => (i - 1 + signals.length) % signals.length)}
                    aria-label="Previous signal"
                    disabled={reducedMotion}
                    className="tally-btn tally-btn-secondary min-h-[36px] !px-3"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={nextIndex}
                    aria-label="Next signal"
                    disabled={reducedMotion}
                    className="tally-btn tally-btn-secondary min-h-[36px] !px-3"
                  >
                    ›
                  </button>
                </>
              )}
              {signals.length > 1 && (
                <div role="tablist" aria-label="Signal indicators" className="ml-1 flex gap-1.5">
                  {signals.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setIndex(i)}
                      aria-label={`Show signal ${i + 1} of ${signals.length}`}
                      aria-current={i === index ? "true" : undefined}
                      className={`h-2 w-2 rounded-full border border-ink ${i === index ? "bg-primary" : "bg-paper2"}`}
                    />
                  ))}
                </div>
              )}
            </div>
            <Link href="/app" className="tally-link font-mono text-[10px] uppercase tracking-[0.08em]">
              OPEN IN FEED →
            </Link>
          </div>
        </div>
      )}

      {round && signals.length > 0 && (
        <div className="mt-5 border-l-2 border-primary pl-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">CURRENT ROUND</p>
          <p className="mt-1 font-mono text-[11px] text-paper2/70">
            Round #{round.round} · bar {round.difficulty} · closes in {round.ends_in_secs != null ? Math.max(0, round.ends_in_secs) : "—"}s
          </p>
        </div>
      )}
    </section>
  );
}
