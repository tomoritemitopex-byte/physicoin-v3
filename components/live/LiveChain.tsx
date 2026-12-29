"use client";

import { useCallback, useEffect, useState } from "react";
import { WireBox } from "@/components/ui-test/WireBox";
import { DataReadout } from "@/components/ui-test/DataReadout";
import { IonButton } from "@/components/ui-test/IonButton";

type Block = {
  number: number;
  status: string;
  winner: string | null;
  winning_ticket: string | null;
  prev_hash: string | null;
  ends_at: string | null;
};

type Win = {
  number: number;
  winning_ticket: string;
  prev_hash: string | null;
  winning_score: number | null;
  winner: string | null;
  ends_at: string | null;
};

type ChainCheck = { valid: boolean | null; brokenAt?: number | null; checked: number };

function short(h: string | null | undefined, head = 6, tail = 4): string {
  if (!h) return "—";
  if (h === "GENESIS") return "genesis";
  const s = String(h);
  return s.length <= head + tail ? s : `${s.slice(0, head)}…${s.slice(-tail)}`;
}

function when(iso: string | null): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const secs = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (secs < 60) return `${secs}s`;
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h`;
  return `${Math.round(hrs / 24)}d`;
}

export default function LiveChain({
  initialBlocks,
  initialWins,
  initialChain,
  confirmed,
  students,
  mined,
}: {
  initialBlocks: Block[];
  initialWins: Win[];
  initialChain: ChainCheck;
  confirmed: number;
  students: number;
  mined: number;
}) {
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);
  const [wins] = useState<Win[]>(initialWins);
  const [chain, setChain] = useState<ChainCheck>(initialChain);
  const [checking, setChecking] = useState(false);
  const [checkedAgo, setCheckedAgo] = useState<number | null>(null);
  const [err, setErr] = useState(false);

  const poll = useCallback(async () => {
    try {
      const r = await fetch("/api/rounds?limit=6", { cache: "no-store" });
      const j = await r.json();
      if (j.ok && Array.isArray(j.rounds)) {
        setBlocks(j.rounds);
        setErr(false);
      } else setErr(true);
    } catch {
      setErr(true);
    }
  }, []);

  useEffect(() => {
    const id = setInterval(poll, 6000);
    return () => clearInterval(id);
  }, [poll]);

  async function check() {
    setChecking(true);
    try {
      const r = await fetch("/api/rounds?view=chain&limit=500", { cache: "no-store" });
      const j = await r.json();
      if (j.ok) {
        setChain({ valid: j.valid, brokenAt: j.brokenAt ?? null, checked: j.checked });
        setCheckedAgo(0);
      }
    } catch {
      setErr(true);
    } finally {
      setChecking(false);
    }
  }

  const height = blocks[0]?.number ?? 0;

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-5xl px-5 pb-16 pt-6 sm:px-8">
        {/* header */}
        <div className="flex items-center justify-between gap-3 border-b border-wire pb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center border border-ion-primary/60 font-display text-sm text-ion-primary">P</span>
            <span className="font-mono text-[11px] tracking-[0.2em] text-plasma/80">PHYSI / CHAIN</span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] text-plasma/50">
            <span className={`inline-block h-2 w-2 rounded-full ${err ? "bg-ion-secondary" : "bg-ion-primary animate-pulse shadow-[0_0_8px_rgba(0,240,255,0.6)]"}`} />
            {err ? "reconnecting" : "live"}
          </div>
        </div>

        {/* the number */}
        <div className="pt-10 sm:pt-14">
          <p className="font-mono text-[11px] tracking-[0.16em] text-ion-primary">Blocks sealed</p>
          <p
            className="mt-2 font-display text-[clamp(3.5rem,15vw,9rem)] leading-[0.85] tracking-[-0.04em] tabular-nums text-plasma"
            aria-live="polite"
          >
            {height ? height.toLocaleString("en-US") : "—"}
          </p>
          <p className="mt-4 max-w-[40ch] font-mono text-[12px] leading-relaxed tracking-[0.04em] text-plasma/45">
            One every 120 seconds · empty blocks still chain.
          </p>
        </div>

        {/* three honest numbers */}
        <div className="mt-9 grid grid-cols-3 gap-px bg-wire">
          <div className="bg-void-lattice/80 p-4">
            <DataReadout label="Sealed by a student" value={mined} tone="primary" />
            <p className="mt-1.5 hidden font-mono text-[10px] text-plasma/35 sm:block">winning tickets</p>
          </div>
          <div className="bg-void-lattice/80 p-4">
            <DataReadout label="Changes confirmed" value={confirmed} tone="plasma" />
            <p className="mt-1.5 hidden font-mono text-[10px] text-plasma/35 sm:block">weighted quorum</p>
          </div>
          <div className="bg-void-lattice/80 p-4">
            <DataReadout label="Students" value={students} tone="plasma" />
            <p className="mt-1.5 hidden font-mono text-[10px] text-plasma/35 sm:block">handles, no emails</p>
          </div>
        </div>

        {/* the proof */}
        <WireBox label="Chain check" tag={chain.valid === true ? "Valid" : chain.valid === false ? "Broken" : "Unchecked"} glow={chain.valid === true ? "primary" : chain.valid === false ? "secondary" : "none"} className="mt-9 p-0">
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.08em] text-plasma/40">Chain check</p>
                <p
                  className={`mt-2 font-display text-xl tracking-tight sm:text-2xl ${
                    chain.valid === true ? "text-ion-primary" : chain.valid === false ? "text-ion-secondary" : "text-plasma"
                  }`}
                >
                  {chain.valid === true
                    ? "Every link matches."
                    : chain.valid === false
                      ? `Broken at ${chain.brokenAt}.`
                      : "Not checked yet."}
                </p>
                <p className="mt-1 font-mono text-[11px] text-plasma/45">
                  {chain.checked ? `${chain.checked} blocks walked` : "—"}
                  {checkedAgo !== null ? " · just now" : ""}
                </p>
              </div>
              <IonButton onClick={check} disabled={checking} className="min-w-[170px]">
                {checking ? "Walking…" : "Check it yourself"}
              </IonButton>
            </div>
            <p className="mt-4 border-t border-wire pt-3 font-mono text-[10px] leading-relaxed text-plasma/40">
              Each block carries the hash of the ticket before it. Change one and every later block fails this check.
            </p>
          </div>
        </WireBox>

        {/* the record */}
        <div className="mt-9">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-mono text-[10px] tracking-[0.08em] text-plasma/45">The record</p>
            <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/30">newest first</p>
          </div>
          <div className="mt-3 divide-y divide-wire border-y border-wire">
            {wins.length > 0 ? (
              wins.map((w) => (
                <div key={w.number} className="flex items-center gap-3 py-3 font-mono text-[12px]">
                  <span className="w-16 shrink-0 tabular-nums text-plasma/45">#{w.number}</span>
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-ion-primary shadow-[0_0_6px_rgba(0,240,255,0.5)]" />
                  <span className="min-w-0 flex-1 truncate">
                    {w.winner ? <span className="text-plasma">@{w.winner}</span> : <span className="text-plasma/45">sealed</span>}{" "}
                    <span className="text-ion-primary">{short(w.winning_ticket, 8, 6)}</span>
                  </span>
                  <span className="hidden shrink-0 text-plasma/35 sm:inline">← {short(w.prev_hash)}</span>
                  <span className="w-10 shrink-0 text-right text-[10px] text-plasma/35">{when(w.ends_at)}</span>
                </div>
              ))
            ) : (
              <div className="py-8 text-center">
                <p className="font-mono text-[11px] tracking-[0.08em] text-plasma/50">No student block yet.</p>
                <p className="mt-2 font-mono text-[10px] leading-relaxed text-plasma/35">
                  The first winning ticket is the first line here.
                </p>
                <a
                  href="/app/mining"
                  className="ion-btn mt-4 min-h-[40px] px-4 text-[10px]"
                >
                  Mine the next one →
                </a>
              </div>
            )}
          </div>
        </div>

        {/* the clock */}
        <div className="mt-9">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-mono text-[10px] tracking-[0.08em] text-plasma/45">The clock</p>
            <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/30">last 6 blocks</p>
          </div>
          <div className="mt-3 divide-y divide-wire border-y border-wire">
            {blocks.map((b) => {
              const isOpen = b.status === "open";
              return (
                <div key={b.number} className="flex items-center gap-3 py-2 font-mono text-[11px]">
                  <span className="w-16 shrink-0 tabular-nums text-plasma/45">#{b.number}</span>
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isOpen ? "bg-ion-secondary" : "bg-plasma/20"}`} />
                  <span className={`min-w-0 flex-1 truncate ${isOpen ? "text-ion-secondary" : "text-plasma/35"}`}>
                    {isOpen ? "open · taking votes" : "sealed · empty"}
                  </span>
                  <span className="w-10 shrink-0 text-right text-[10px] text-plasma/35">{when(b.ends_at)}</span>
                </div>
              );
            })}
            {blocks.length === 0 && (
              <p className="py-6 text-center font-mono text-[11px] tracking-[0.06em] text-plasma/35">
                Waiting for the first block.
              </p>
            )}
          </div>
        </div>

        <p className="mt-6 font-mono text-[10px] leading-relaxed text-plasma/35">
          Most blocks are empty on purpose: the clock seals one every two minutes whether or not anyone is here, so an
          empty block is proof the chain was running — not proof someone was. The numbers above are the real ones,
          including the small ones.
        </p>

        <div className="mt-8 flex flex-wrap gap-2">
          <a href="/app" className="ion-btn ion-btn--secondary min-h-[44px] px-4 text-[10px]">
            ← Open the app
          </a>
          <a href="/" className="ion-btn ion-btn--secondary min-h-[44px] px-4 text-[10px]">
            What is PhysiCoin
          </a>
        </div>
      </div>
    </div>
  );
}
