"use client";

import { useCallback, useEffect, useState } from "react";
import { WireBox } from "@/components/ui-test/WireBox";
import { DataReadout } from "@/components/ui-test/DataReadout";

type RoundRow = {
  number: number;
  status: string;
  winning_score: number | null;
  winning_ticket?: string | null;
  winner: string | null;
  reward: string;
  prev_hash?: string | null;
  tx_root?: string | null;
  tx_count?: number | null;
  lattice_order?: number | null;
  difficulty?: number | null;
};

type Leader = { nickname: string; wins: number; earned: string; best_score: number };
type Tx = { id: string; title: string; venue: string; event_date: string; status: string };
type Cell = { row: number; col: number; hall: string; period: string; programme: string; level: string };

type Detail = {
  block: RoundRow & { winning_ticket?: string | null; prev_hash?: string | null; tx_root?: string | null; tx_count?: number | null; lattice_order?: number };
  txs: Tx[];
  grid_hex: string | null;
  lattice_order?: number;
  lattice_preview: Cell[] | null;
};

const ROUNDS_CACHE = "physi_rounds_cache_v3";
const LEADERS_CACHE = "physi_leaders_cache_v3";

function shortHex(h: string | null | undefined, head = 8, tail = 6): string {
  if (!h) return "—";
  if (h === "GENESIS") return "GENESIS";
  const s = String(h).toLowerCase();
  if (s.length <= head + tail + 1) return s;
  return `${s.slice(0, head)}…${s.slice(-tail)}`;
}

function loadCache<T>(key: string): T | null {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
function saveCache<T>(key: string, v: T) {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") return;
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
}

export default function RoundsPage() {
  const [rounds, setRounds] = useState<RoundRow[]>([]);
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [details, setDetails] = useState<Record<number, Detail>>({});
  const [detailLoading, setDetailLoading] = useState<number | null>(null);
  const [detailError, setDetailError] = useState<Record<number, string>>({});

  const fetchRounds = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await fetch("/api/rounds?limit=30", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.message || "Could not load rounds.");
      const list: RoundRow[] = (j.rounds || []) as RoundRow[];
      setRounds(list);
      saveCache(ROUNDS_CACHE, list);
      const lr = await fetch("/api/rounds?view=leaders&limit=10", { cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (lr?.ok && Array.isArray(lr.leaders)) {
        setLeaders(lr.leaders as Leader[]);
        saveCache(LEADERS_CACHE, lr.leaders);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not load rounds.";
      if (rounds.length > 0) {
        setError(`${msg} — showing cached chain.`);
      } else {
        const cached = loadCache<RoundRow[]>(ROUNDS_CACHE);
        if (cached && cached.length > 0) {
          setRounds(cached);
          setError(`${msg} — showing cached chain.`);
        } else {
          setError(msg);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cr = loadCache<RoundRow[]>(ROUNDS_CACHE);
    if (cr && cr.length > 0) setRounds(cr);
    const cl = loadCache<Leader[]>(LEADERS_CACHE);
    if (cl && cl.length > 0) setLeaders(cl);
    fetchRounds();
  }, [fetchRounds]);

  const toggle = useCallback(async (n: number) => {
    if (expanded === n) {
      setExpanded(null);
      return;
    }
    setExpanded(n);
    if (details[n]) return;
    setDetailLoading(n);
    setDetailError((m) => ({ ...m, [n]: "" }));
    try {
      const r = await fetch(`/api/rounds?round=${n}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.message || j.code || "Could not load block.");
      const d: Detail = { block: j.block, txs: j.txs || [], grid_hex: j.grid_hex ?? null, lattice_order: j.lattice_order, lattice_preview: j.lattice_preview ?? null };
      setDetails((m) => ({ ...m, [n]: d }));
      setRounds((prev) => prev.map((row) => row.number === n ? { ...row, prev_hash: d.block.prev_hash ?? row.prev_hash, winning_ticket: (d.block as any).winning_ticket ?? (row as any).winning_ticket, tx_root: d.block.tx_root ?? row.tx_root, tx_count: (d.block as any).tx_count ?? row.tx_count } : row));
    } catch (e) {
      setDetailError((m) => ({ ...m, [n]: e instanceof Error ? e.message : "Could not load block." }));
    } finally {
      setDetailLoading(null);
    }
  }, [expanded, details]);

  const closedCount = rounds.filter((r) => r.status === "closed").length;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="kicker text-ion-primary">Ledger</p>
          <h1 className="mt-1 font-display text-4xl leading-none tracking-tight text-plasma sm:text-5xl">
            Round history<span className="text-ion-secondary">.</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-plasma/60">
            Every block locks timetable slips. Tap a row to see how{" "}
            <span className="font-mono text-[11px] text-plasma/80">prev_hash → winning_ticket</span> links to{" "}
            <span className="font-mono text-[11px] text-plasma/80">tx_root</span>.
          </p>
        </div>
        <div className="flex gap-px bg-wire">
          <div className="bg-void-lattice/80 px-4 py-2">
            <DataReadout label="Blocks" value={rounds.length} tone="primary" />
          </div>
          <div className="bg-void-lattice/80 px-4 py-2">
            <DataReadout label="Sealed" value={closedCount} tone="plasma" />
          </div>
        </div>
      </div>

      {leaders.length > 0 && (
        <WireBox label="Leaderboard" tag="Top miners" className="mt-5 p-0">
          <div className="divide-y divide-wire">
            {leaders.map((l, i) => (
              <div key={l.nickname} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <span
                    className={`grid h-6 w-6 place-items-center border font-mono text-[10px] tabular-nums ${
                      i === 0
                        ? "border-ion-primary/60 bg-ion-primary/10 text-ion-primary"
                        : i === 2
                          ? "border-ion-secondary/50 bg-ion-secondary/10 text-ion-secondary"
                          : "border-wire text-plasma/50"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="font-mono text-[12px] text-plasma">@{l.nickname}</span>
                </div>
                <span className="font-mono text-[11px] text-plasma/50">
                  {l.wins} wins · <span className="text-ion-primary">+{l.earned}</span> · best {l.best_score}
                </span>
              </div>
            ))}
          </div>
        </WireBox>
      )}

      {loading ? (
        <div className="mt-5 space-y-2">
          {[0, 1, 2, 3].map((k) => <div key={k} className="h-[52px] animate-pulse border border-wire bg-void-lattice/50" />)}
        </div>
      ) : error && rounds.length === 0 ? (
        <div className="mt-5 border border-ion-secondary/30 bg-ion-secondary/5 px-4 py-3 font-mono text-[11px] text-ion-secondary">
          {error} <button onClick={fetchRounds} className="ml-2 underline">Retry</button>
        </div>
      ) : (
        <>
          {error && <p className="mt-3 font-mono text-[11px] text-ion-secondary/80">{error}</p>}
          <div className="mt-5 space-y-2">
            {rounds.map((r) => {
              const isOpen = expanded === r.number;
              const d = details[r.number];
              const isLoading = detailLoading === r.number;
              return (
                <div key={r.number} className={`border bg-void-lattice/60 transition-colors ${isOpen ? "border-ion-primary/40" : "border-wire hover:border-ion-primary/30"}`}>
                  <button
                    onClick={() => toggle(r.number)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-3 text-left font-mono text-[12px] sm:px-4"
                    aria-expanded={isOpen}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={`grid h-5 w-5 place-items-center border border-wire text-[10px] ${isOpen ? "border-ion-primary text-ion-primary" : "text-plasma/40"}`}>{isOpen ? "−" : "+"}</span>
                      <span className="font-bold tabular-nums text-plasma">#{r.number}</span>
                      <span
                        className={`hidden border px-2 py-0.5 text-[10px] sm:inline ${
                          r.status === "closed"
                            ? "border-ion-primary/30 bg-ion-primary/5 text-ion-primary"
                            : "border-wire text-plasma/50"
                        }`}
                      >
                        {r.status === "closed" ? (r.winner ? `@${r.winner}` : "empty") : "open…"}
                      </span>
                    </span>
                    <span className="hidden text-plasma/50 sm:inline">{r.winning_score !== null ? `score ${r.winning_score}` : "—"}</span>
                    <span className="text-plasma/70">+{r.reward} <span className="text-[10px] text-plasma/40">$PHY</span></span>
                    <span className="hidden text-plasma/40 sm:inline" title={r.prev_hash || undefined}>{r.prev_hash ? shortHex(r.prev_hash, 6, 4) : ""}</span>
                    <span className="text-plasma/30">{isOpen ? "▴" : "▾"}</span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-wire bg-void/60 px-3 py-4 sm:px-4">
                      {isLoading ? (
                        <div className="space-y-2 py-2"><div className="h-4 animate-pulse bg-wire/50" /><div className="h-20 animate-pulse bg-wire/40" /></div>
                      ) : detailError[r.number] ? (
                        <div className="border border-ion-secondary/30 bg-ion-secondary/5 px-3 py-2 font-mono text-[11px] text-ion-secondary">
                          {detailError[r.number]} <button onClick={() => toggle(r.number)} className="ml-2 underline">Retry</button>
                        </div>
                      ) : d ? (
                        <>
                          <div className="border border-wire bg-void-lattice/60 p-4">
                            <p className="font-mono text-[10px] tracking-[0.08em] text-plasma/40">Chain linkage</p>
                            <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                              <span className="border border-ion-primary/30 bg-ion-primary/5 px-2.5 py-1 text-ion-primary" title={d.block.prev_hash || undefined}>prev {shortHex(d.block.prev_hash, 8, 6)}</span>
                              <span className="text-ion-secondary">→</span>
                              <span className="border border-ion-primary/30 bg-ion-primary/5 px-2.5 py-1 text-ion-primary" title={(d.block as any).winning_ticket || undefined}>ticket {d.block.winning_ticket ? shortHex((d.block as any).winning_ticket, 8, 6) : "— empty"}</span>
                              <span className="text-ion-secondary">→</span>
                              <span className="border border-wire px-2.5 py-1 text-plasma/70" title={d.block.tx_root || undefined}>tx_root {shortHex(d.block.tx_root, 8, 6)}</span>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[11px] text-plasma/50">
                              <span>txs <b className="text-plasma tabular-nums">{d.block.tx_count ?? d.txs.length}</b> · status <b className="text-plasma">{d.block.status}</b></span>
                              <span className="text-right">order <b className="text-plasma">{(d.block as any).lattice_order ?? d.lattice_order ?? "—"}</b> · score <b className="text-plasma">{d.block.winning_score ?? "—"}</b></span>
                            </div>
                          </div>

                          <div className="mt-4">
                            <p className="font-mono text-[10px] tracking-[0.08em] text-plasma/40">Txs in this block · up to 12</p>
                            {d.txs.length === 0 ? (
                              <p className="mt-2 border border-dashed border-wire px-3 py-4 text-center font-mono text-[11px] text-plasma/40">Empty block — still chained, no slips this round.</p>
                            ) : (
                              <ul className="mt-2 divide-y divide-wire border border-wire">
                                {d.txs.map((t) => (
                                  <li key={t.id} className="flex items-center justify-between gap-3 px-3 py-2 font-mono text-[11px]">
                                    <span className="truncate"><span className="font-bold text-plasma">{t.venue}</span> <span className="text-plasma/50">· {t.title}</span></span>
                                    <span className="shrink-0 text-plasma/40">{String(t.event_date).slice(0, 10)} · {t.status}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div className="mt-4">
                            <p className="font-mono text-[10px] tracking-[0.08em] text-plasma/40">Lattice grid preview · winner&apos;s timetable</p>
                            {d.lattice_preview && d.lattice_preview.length > 0 ? (
                              <>
                                <div className="mt-2 grid gap-1 border border-wire bg-void-lattice/60 p-2" style={{ gridTemplateColumns: `repeat(${Math.sqrt(d.lattice_preview.length) || 6}, minmax(0, 1fr))` }}>
                                  {d.lattice_preview.slice(0, Math.min(d.lattice_preview.length, 36)).map((c) => (
                                    <div key={`${c.row}-${c.col}`} className="border border-wire bg-void px-1 py-1.5 text-center">
                                      <p className="font-mono text-[8px] leading-none text-plasma/40">{c.period}</p>
                                      <p className="mt-0.5 font-display text-[11px] leading-none text-plasma">{c.hall}</p>
                                      <p className="mt-0.5 truncate font-mono text-[8px] leading-none text-plasma/50">{c.level}</p>
                                    </div>
                                  ))}
                                </div>
                                <p className="mt-2 font-mono text-[10px] text-plasma/40">v{d.block.number} · {d.lattice_preview.length} cells · ticket {d.block.winning_ticket ? shortHex((d.block as any).winning_ticket, 10, 6) : "—"}</p>
                              </>
                            ) : d.grid_hex ? (
                              <div className="mt-2 border border-wire bg-void-lattice/60 p-3">
                                <div className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${d.lattice_order || 6}, minmax(0, 1fr))` }}>
                                  {[...d.grid_hex].slice(0, (d.lattice_order || 6) * (d.lattice_order || 6) * 2).map((ch, i) => (
                                    <div key={i} className="grid h-7 place-items-center bg-void font-mono text-[10px] text-plasma/60">{ch.toUpperCase()}</div>
                                  ))}
                                </div>
                                <p className="mt-2 font-mono text-[10px] text-plasma/40">raw nibble grid · {d.lattice_order || 6}×{d.lattice_order || 6}</p>
                              </div>
                            ) : (
                              <p className="mt-2 border border-dashed border-wire px-3 py-4 text-center font-mono text-[11px] text-plasma/40">
                                This block closed empty — no timetable was recorded in it.{" "}
                                <a href="/app/schedule" className="text-ion-primary underline">
                                  See the current timetable →
                                </a>
                              </p>
                            )}
                          </div>
                        </>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
            {rounds.length === 0 && <p className="text-sm text-plasma/40">No rounds yet.</p>}
          </div>
        </>
      )}
    </div>
  );
}
