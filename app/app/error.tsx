"use client";

export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-24 lg:pb-10">
      <div className="mt-10 border-[3px] border-ink bg-paper-2 p-6 shadow-brutal sm:p-8">
        <p className="kicker text-brick">signal lost</p>
        <h1 className="mt-2 text-3xl sm:text-4xl">THE FEED STUMBLED.</h1>
        <p className="mt-3 max-w-lg text-[15px] leading-6 text-ink/70">
          Something broke while loading this door. Nothing was faked to cover it —
          the road just stopped. Try again; if it keeps failing, the ledger may be down.
        </p>
        <button
          onClick={reset}
          className="mt-5 rounded-brutal border-2 border-ink bg-lime px-4 py-2 font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-ink-2 shadow-brutal-sm hover:bg-lime/85"
        >
          try again
        </button>
        {error?.message && (
          <p className="mt-4 font-mono text-[11px] text-ink/45">{error.message}</p>
        )}
      </div>
    </div>
  );
}
