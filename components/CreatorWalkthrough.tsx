"use client";

import { useEffect, useState } from "react";

const STEPS = [
  {
    title: "✦ Someone left the lights on",
    body: "This is the campus desk. It watches the school while nobody signs it — the seal is enough. Take the tour; it is short.",
  },
  {
    title: "System status",
    body: "What the campus runs on: the ledger, session signing, the AI tutor. Green means configured. A missing piece tells you exactly what to set — it never hides.",
  },
  {
    title: "Event log",
    body: "The campus speaks here. Errors are recorded and so is quiet. Quiet is good.",
  },
  {
    title: "Schools & disputes",
    body: "Where the campus grows. Verify schools, settle disputes, bless venues. Decisions are logged; the Creator stays a rumor.",
  },
  {
    title: "The estate",
    body: "Houses rise from what the campus actually does — real departments, real events — never from decoration. Visit it at /app/estate when the tour is done.",
  },
] as const;

const KEY = "physi_creator_intro_seen";

export default function CreatorWalkthrough() {
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) setStep(0);
    } catch {}
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") dismiss();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function dismiss() {
    setStep(null);
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
  }

  const open = step !== null;
  const current = open ? STEPS[step] : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setStep(0)}
        className="rounded-full border border-sky/30 bg-paper-2 px-3 py-1 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        ✦ Show intro
      </button>

      {open && current && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/70 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Creator walkthrough"
        >
          <div className="w-full max-w-md border-[3px] border-ink bg-paper-2 p-5 shadow-brutal">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-base">{current.title}</h2>
              <button
                type="button"
                onClick={dismiss}
                autoFocus
                aria-label="Skip walkthrough"
                className="rounded-full border border-sky/30 px-2 py-0.5 text-xs font-bold text-ink/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                Skip
              </button>
            </div>
            <p className="mt-2 text-sm leading-6 text-ink/75">{current.body}</p>

            <div className="mt-4 flex items-center justify-between">
              <div className="flex gap-1.5" aria-hidden="true">
                {STEPS.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 w-4 rounded-full ${i === step ? "bg-accent" : "bg-ink/20"}`}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                {step! > 0 && (
                  <button
                    type="button"
                    onClick={() => setStep(step! - 1)}
                    className="rounded-full border border-sky/30 bg-paper-2 px-3 py-1 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    ← Back
                  </button>
                )}
                {step! < STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStep(step! + 1)}
                    className="rounded-full bg-accent px-4 py-1 text-xs font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    Next →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={dismiss}
                    className="rounded-full bg-lime px-4 py-1 text-xs font-bold text-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    Seal it ✦
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
