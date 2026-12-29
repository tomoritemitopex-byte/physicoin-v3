"use client";
import { useState, useCallback } from "react";
import { BUILDINGS } from "@/lib/campus";
import { PERIODS } from "@/lib/schedule";

const HALLS = BUILDINGS.slice(0, 6);
const TIMES = PERIODS;

function getCreds(): { uid: string | null; token: string } {
  try {
    const raw = localStorage.getItem("physi_profile");
    const p = raw ? JSON.parse(raw) : null;
    const uid = p?.id || null;
    const token = localStorage.getItem("physi_session") || "";
    return { uid, token };
  } catch {
    return { uid: null, token: "" };
  }
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function QuizPost({
  onPosted,
  variant = "road",
}: {
  onPosted?: () => void;
  variant?: "road" | "board";
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [hall, setHall] = useState<string | null>(null);
  const [period, setPeriod] = useState<string | null>(null);
  const [course, setCourse] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const reset = useCallback(() => {
    setStep(1);
    setHall(null);
    setPeriod(null);
    setCourse("");
    setMsg("");
    setBusy(false);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setMsg("");
  }, []);

  function pickHall(code: string) {
    setHall(code);
    setStep(2);
    setMsg("");
  }
  function pickPeriod(p: string) {
    setPeriod(p);
    setStep(3);
    setMsg("");
  }

  async function submit() {
    const { uid, token } = getCreds();
    if (!uid) {
      setMsg("Create a handle on Profile first.");
      return;
    }
    if (!hall || !period) {
      setMsg("Pick a hall and time first.");
      return;
    }
    if (!course.trim()) {
      setMsg("Add the course next — what moved?");
      return;
    }
    const payload = {
      title: course.trim().slice(0, 200),
      venue: hall.trim().slice(0, 200),
      event_date: todayISO(),
      event_time: period,
      scope_type: "general",
      created_by: uid,
      token: token || undefined,
      _mine: true,
    };

    setBusy(true);
    setMsg("Posting…");
    try {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (token) headers["authorization"] = `Bearer ${token}`;
      const r = await fetch("/api/timetable", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) {
        if (j.code === "NO_TOKEN") {
          setMsg("Unlock your wallet on Profile — we need your session to post.");
          return;
        }
        throw new Error(j.message || "Post failed.");
      }
      if (j.duplicate) {
        setMsg("That notice already exists.");
        return;
      }
      const mine = j.mining || null;
      setMsg(mine ? `Posted — awaiting votes (server ticket via ${mine.via || "auto"}, round ${mine.round || "—"}).` : "Posted — awaiting votes.");
      setCourse("");
      onPosted?.();
      setTimeout(() => {
        setOpen(false);
        reset();
      }, 700);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Post failed.");
    } finally {
      setBusy(false);
    }
  }

  const pct = step === 1 ? 33 : step === 2 ? 66 : 100;
  const hint = step === 1 ? "Which hall moved?" : step === 2 ? "When?" : "What course?";

  if (!open) {
    return (
      <button
        onClick={() => {
          setOpen(true);
          reset();
        }}
        className={`ion-btn min-h-[44px] ${variant === "board" ? "w-full" : ""}`}
      >
        {variant === "board" ? "Post a slip" : "+ Post"}
      </button>
    );
  }

  return (
    <div className="border border-ion-primary/40 bg-void-lattice/80 p-4">
      {/* progress */}
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/50">
          {step}/3 · {hint}
        </p>
        <button
          onClick={close}
          aria-label="Close"
          className="border border-wire px-2 py-1 font-mono text-[10px] text-plasma/50 transition-colors hover:border-ion-primary/40 hover:text-plasma"
        >
          ✕
        </button>
      </div>
      <div className="mt-2 h-1 overflow-hidden bg-wire">
        <div
          className="h-full bg-ion-primary transition-all duration-300"
          style={{ width: `${pct}%` }}
          aria-hidden
        />
      </div>

      {/* Step 1 */}
      {step === 1 && (
        <div className="mt-3">
          <p className="font-display text-[15px] leading-tight text-plasma">Which hall moved?</p>
          <p className="mt-1 font-mono text-[11px] text-plasma/45">Tap one — prompt is the interface.</p>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {HALLS.map((b) => (
              <button
                key={b.id}
                onClick={() => pickHall(b.code)}
                aria-pressed={hall === b.code}
                className={`border px-2 py-3 text-center transition ${
                  hall === b.code
                    ? "border-ion-primary bg-ion-primary/15 text-ion-primary"
                    : "border-wire bg-void hover:border-ion-primary/40 hover:bg-ion-primary/5"
                }`}
              >
                <span className="block text-[16px]" aria-hidden>
                  {b.icon}
                </span>
                <span className="mt-1 block font-mono text-[11px] text-plasma">{b.code}</span>
                <span className="block font-mono text-[9px] leading-none text-plasma/45">{b.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 2 */}
      {step === 2 && (
        <div className="mt-3">
          <div className="flex items-center gap-2">
            <span className="border border-ion-primary/40 bg-ion-primary/5 px-2 py-0.5 font-mono text-[11px] text-ion-primary">
              {hall} ✓
            </span>
            <button onClick={() => setStep(1)} className="font-mono text-[11px] text-plasma/50 hover:text-plasma">
              ← back
            </button>
          </div>
          <p className="mt-3 font-display text-[15px] leading-tight text-plasma">When?</p>
          <p className="mt-1 font-mono text-[11px] text-plasma/45">Pick the period — one tap.</p>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {TIMES.map((t) => (
              <button
                key={t}
                onClick={() => pickPeriod(t)}
                aria-pressed={period === t}
                className={`border px-3 py-3 font-mono text-sm tabular-nums transition ${
                  period === t
                    ? "border-ion-primary bg-ion-primary/15 text-ion-primary"
                    : "border-wire bg-void text-plasma/80 hover:border-ion-primary/40 hover:bg-ion-primary/5"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 3 */}
      {step === 3 && (
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="border border-ion-primary/40 bg-ion-primary/5 px-2 py-0.5 font-mono text-[11px] text-ion-primary">
              {hall} ✓
            </span>
            <span className="border border-ion-primary/40 bg-ion-primary/5 px-2 py-0.5 font-mono text-[11px] text-ion-primary">
              {period} ✓
            </span>
            <button onClick={() => setStep(2)} className="font-mono text-[11px] text-plasma/50 hover:text-plasma">
              ← back
            </button>
          </div>
          <p className="mt-3 font-display text-[15px] leading-tight text-plasma">What course?</p>
          <p className="mt-1 font-mono text-[11px] text-plasma/45">One field only — then confirm.</p>
          <input
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !busy && course.trim()) submit();
            }}
            placeholder="e.g. Physiology lecture — Hall B → Hall C"
            autoFocus
            className="ion-input mt-3 w-full"
            maxLength={200}
          />
          <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[10px] text-plasma/40">
            <span>{course.trim().length}/200</span>
            <span>Posts to the feed · awaits votes</span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              onClick={submit}
              disabled={busy || !course.trim()}
              className="ion-btn min-h-[44px]"
            >
              {busy ? "Pinning…" : "Confirm & pin"}
            </button>
            <button onClick={close} className="px-2 font-mono text-[11px] text-plasma/50 hover:text-plasma">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* progress dots */}
      <div className="mt-4 flex items-center justify-center gap-1.5" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={`h-1 transition-all ${step === n ? "w-6 bg-ion-primary" : n < step ? "w-3 bg-ion-primary/40" : "w-3 bg-wire"}`}
          />
        ))}
      </div>

      {msg && (
        <p className="mt-3 border border-wire bg-void px-3 py-2 font-mono text-[11px] leading-relaxed text-plasma/60" role="status" aria-live="polite">
          {msg}
        </p>
      )}
    </div>
  );
}
