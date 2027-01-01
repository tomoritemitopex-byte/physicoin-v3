"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Round = {
  round: number;
  ends_in_secs: number;
  reward?: number;
  leader?: { user_id: string; score: number; ticket: string } | null;
  status: string;
  lattice_order: number;
  difficulty: number;
  prev_hash: string;
};

type Receipt = {
  round: number | string | null;
  reward: string | number;
  score: number;
  nonce: string | number;
  created_at: string;
};

type Dash = {
  balance?: string;
  current_ticket?: string | null;
  current_round?: number | null;
  submits_this_round?: number;
  receipts?: Receipt[];
  stats?: {
    accepted_proofs: number;
    total_rewards: string;
    best_score: number;
    rounds_won: number;
  };
};

function readProfile(): { uid: string | null; handle: string } {
  try {
    const p = JSON.parse(localStorage.getItem("physi_profile") || "null");
    return { uid: p?.id || null, handle: p?.nickname || "" };
  } catch {
    return { uid: null, handle: "" };
  }
}

function readSession(): string {
  try {
    return localStorage.getItem("physi_session") || "";
  } catch {
    return "";
  }
}

function clock(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function shortHash(h: string): string {
  if (!h || h === "GENESIS") return "GENESIS";
  if (h.length <= 16) return h;
  return `${h.slice(0, 8)}…${h.slice(-4)}`;
}

function stamp(iso: string): string {
  return String(iso || "").replace("T", " ").slice(0, 16);
}

export default function TallyMining() {
  const [hydrated, setHydrated] = useState(false);
  const [uid, setUid] = useState<string | null>(null);
  const [session, setSession] = useState("");
  const [round, setRound] = useState<Round | null>(null);
  const [dash, setDash] = useState<Dash | null>(null);
  const [left, setLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pulsed, setPulsed] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgKind, setMsgKind] = useState<"info" | "success" | "error">("info");
  const mounted = useRef(true);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    setLoadError("");
    try {
      const rr = await fetch("/api/mining?round=current", { cache: "no-store" });
      const rj = await rr.json().catch(() => ({}));
      if (mounted.current && rj?.ok) {
        setRound({
          round: Number(rj.round) || 0,
          ends_in_secs: Number(rj.ends_in_secs) || 0,
          reward: Number(rj.reward) || 1,
          leader: rj.leader || null,
          status: String(rj.status || ""),
          lattice_order: Number(rj.lattice_order) || 0,
          difficulty: Number(rj.difficulty) || 0,
          prev_hash: String(rj.prev_hash || "GENESIS"),
        });
        setLeft(Math.max(0, Number(rj.ends_in_secs) || 0));
      } else if (!rr.ok) {
        throw new Error(rj?.message || "Round unavailable.");
      }

      const id = readProfile().uid;
      const tok = readSession();
      if (id && tok) {
        const dr = await fetch(`/api/mining?user_id=${encodeURIComponent(id)}`, {
          headers: { authorization: `Bearer ${tok}` },
          cache: "no-store",
        });
        const dj = await dr.json().catch(() => ({}));
        if (mounted.current && dr.ok && dj?.ok) {
          setDash({
            balance: dj.balance,
            current_ticket: dj.current_ticket || null,
            current_round: dj.current_round ?? null,
            submits_this_round: Number(dj.submits_this_round) || 0,
            receipts: Array.isArray(dj.receipts) ? dj.receipts : [],
            stats: {
              accepted_proofs: Number(dj.stats?.accepted_proofs) || 0,
              total_rewards: String(dj.stats?.total_rewards ?? "0"),
              best_score: Number(dj.stats?.best_score) || 0,
              rounds_won: Number(dj.stats?.rounds_won) || 0,
            },
          });
        }
      } else if (mounted.current) {
        setDash(null);
      }
    } catch (e) {
      if (mounted.current) setLoadError(e instanceof Error ? e.message : "Could not load the round.");
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    const p = readProfile();
    setUid(p.uid);
    setSession(readSession());
    setHydrated(true);
    load();
    const poll = setInterval(() => load({ silent: true }), 15000);
    return () => {
      mounted.current = false;
      clearInterval(poll);
    };
  }, [load]);

  useEffect(() => {
    if (round?.ends_in_secs == null) return;
    setLeft(Math.max(0, round.ends_in_secs));
  }, [round?.round, round?.ends_in_secs]);

  useEffect(() => {
    const t = setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          load({ silent: true });
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [load]);

  const stats = useMemo(
    () => dash?.stats ?? { accepted_proofs: 0, total_rewards: "0", best_score: 0, rounds_won: 0 },
    [dash]
  );
  const submits = dash?.submits_this_round ?? 0;
  const receipts = dash?.receipts ?? [];
  const locked = hydrated && !!uid && !session;

  async function mine() {
    if (!uid) {
      setMsgKind("error");
      setMsg("Create a handle on Profile first.");
      return;
    }
    if (!session) {
      setMsgKind("error");
      setMsg("Unlock your wallet on Profile, then come back.");
      return;
    }
    setBusy(true);
    setMsgKind("info");
    setMsg("Grinding 64 tickets and keeping your best…");
    try {
      const r = await fetch("/api/mining", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${session}` },
        body: JSON.stringify({ user_id: uid }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setMsgKind("success");
        setMsg("Ticket submitted — a ticket is not a win. Lowest ticket at close takes the round.");
        setPulsed(true);
        setTimeout(() => setPulsed(false), 1500);
        await load({ silent: true });
      } else {
        setMsgKind("error");
        setMsg(String(j?.message || "No ticket this time — try again."));
      }
    } catch {
      setMsgKind("error");
      setMsg("Network error — try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="tally-stage tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker stage-kicker">ONE TAP · ONE TICKET · LOWEST WINS</p>
          <h1 className="mt-1.5 font-display text-[40px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[58px]">
            <span className="sm:hidden">MINE.</span>
            <span className="hidden sm:inline">MINE{round ? ` · ROUND ${round.round}` : loading ? " · ROUND …" : " · ROUND —"}</span>
          </h1>
          <p className="mt-2 max-w-[600px] text-sm leading-relaxed text-paper2/78">
            Tap once — we grind 64 tickets and keep your best.{" "}
            <span className="font-semibold text-ink">Lower ticket wins</span> when the round closes.
          </p>
          <p className="mt-1 font-mono text-[9px] leading-relaxed text-paper2/60">
            Posting a venue change also grinds a ticket.
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-[46px] font-bold leading-[0.9] text-ink sm:text-[54px]">{clock(left)}</p>
          <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-paper2/65">
            ENDS IN · {submits}/25 ENTRIES USED
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_430px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="tally-card tally-rise p-4 sm:p-5">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">ROUND CONSOLE</p>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
              <div className="num-object min-w-0 p-2.5 sm:p-3">
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">ROUND</p>
                <p className="mt-1 font-display text-[24px] font-bold leading-[0.9] text-ink sm:text-[30px]">
                  {round ? round.round : "—"}
                </p>
                <p className="mt-1 font-mono text-[8px] text-sage-ink">{round ? "● LIVE" : "SYNCING"}</p>
              </div>
              <div className="num-object min-w-0 p-2.5 sm:p-3">
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">ENDS IN</p>
                <p className="mt-1 font-display text-[24px] font-bold leading-[0.9] text-ink sm:text-[30px]">{clock(left)}</p>
                <p className="mt-1 font-mono text-[8px] text-muted">{submits}/25 entries used</p>
              </div>
              <div className="num-object min-w-0 p-2.5 sm:p-3">
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">BAR TO BEAT</p>
                <p className="mt-1 font-display text-[24px] font-bold leading-[0.9] text-ink sm:text-[30px]">
                  {round ? round.difficulty : "—"}
                </p>
                <p className="mt-1 font-mono text-[8px] text-muted">lower ticket wins</p>
              </div>
            </div>

            <hr className="tally-rule my-4" />

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-full sm:max-w-[360px]">
                <h2 className="font-display text-[22px] font-bold leading-none text-ink">Tap to mine</h2>
                <p className="mt-2 text-[12px] leading-relaxed text-muted">
                  We deal 64 behind the tap and keep your best. Lowest ticket at close takes the round.
                </p>
              </div>
              <button
                onClick={mine}
                disabled={busy || loading || (hydrated && submits >= 25)}
                className={`tally-btn w-full sm:w-[280px] ${busy ? "is-pressing" : ""}`}
              >
                {busy ? "GRINDING…" : submits >= 25 && uid ? "ENTRY LIMIT REACHED" : "MINE THIS ROUND"}
              </button>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="border border-border bg-paper p-3">
                <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">YOUR TICKET</p>
                <p className="mt-1 truncate font-mono text-[12px] font-semibold text-ink" title={dash?.current_ticket || ""}>
                  {dash?.current_ticket ? shortHash(dash.current_ticket) : "—"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {dash?.current_ticket ? "Lowest wins — tap to improve" : "No ticket yet this round"}
                </p>
              </div>
              <div className="border border-border bg-paper p-3">
                <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">LEADER TICKET</p>
                <p className="mt-1 truncate font-mono text-[12px] font-semibold text-ink" title={round?.leader?.ticket || ""}>
                  {round?.leader?.ticket ? shortHash(round.leader.ticket) : "—"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {round?.leader?.ticket ? "Current best — beat it" : "No entry yet"}
                </p>
              </div>
            </div>

            {msg && (
              <div
                role="status"
                aria-live="polite"
                className={`mt-3 border px-3 py-2.5 font-mono text-[11px] leading-relaxed ${
                  msgKind === "error"
                    ? "border-primary bg-primary/10 text-primary"
                    : msgKind === "success"
                      ? "border-sage-ink bg-sage/15 text-sage-ink"
                      : "border-border bg-paper text-ink"
                }`}
              >
                {msg}
                {msgKind === "success" && (
                  <>
                    {" "}
                    <a href="/live" className="font-semibold underline">
                      watch the chain →
                    </a>
                  </>
                )}
              </div>
            )}

            {locked && (
              <p className="mt-3 border border-border bg-paper px-3 py-2 font-mono text-[10px] text-primary">
                Wallet locked — <a href="/app/profile" className="underline">unlock on Profile</a> to mine.
              </p>
            )}
            {loadError && (
              <p className="mt-3 flex items-center justify-between gap-2 border border-primary bg-primary/10 px-3 py-2 font-mono text-[10px] text-primary">
                <span>{loadError}</span>
                <button onClick={() => load()} className="font-semibold underline">
                  Retry
                </button>
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 font-mono text-[9px] text-muted">
              <span>Lower ticket wins · entries reset every round</span>
              <span className="tabular-nums">
                {stats.accepted_proofs} entries · {stats.rounds_won} wins · {stats.total_rewards} $PHY earned
              </span>
            </div>
          </div>

          <div className="tally-card-flat p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">REWARD · THIS ROUND</p>
            <p className="mt-2 text-[13px] leading-relaxed text-ink">
              If your ticket is lowest and reward eligibility is met, this round pays{" "}
              <strong>1 $PHY</strong> to your handle. Wallet balance is capped at <strong>10,000 $PHY</strong>; a capped
              wallet does not receive additional balance.
            </p>
            <p className="mt-2 font-mono text-[9px] leading-relaxed text-muted">
              If invited, the inviter receives a separate 0.5 $PHY first-win reward when actually paid. No XP, streak,
              difficulty, bar, or session bonus changes payout. Submitting a ticket does not mean you won.
            </p>
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <div className={`tally-block-stage ${pulsed ? "is-hit" : ""}`}>
            <div key={round?.round ?? "idle"} className="tally-block" aria-hidden="true">
              <div className="tally-block-face tally-block-front">
                <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-paper2/65">ONE EVENT · ONE BLOCK</p>
                <p className="font-display text-[32px] font-extrabold leading-[0.86] tracking-[-0.02em] text-ink">SEALED.</p>
                <div className="tally-seal">
                  <span className="font-display text-[22px] font-extrabold leading-none">TRUE</span>
                </div>
              </div>
              <div className="tally-block-face tally-block-back" />
              <div className="tally-block-face tally-block-right" />
              <div className="tally-block-face tally-block-left" />
              <div className="tally-block-face tally-block-top" />
              <div className="tally-block-face tally-block-bottom" />
            </div>
            <div className="tally-block-caption">
              <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-paper2/65">PREV CLOSED TICKET</p>
              <p className="mt-1 break-all font-mono text-[10px] text-ink">{round?.prev_hash || "GENESIS"}</p>
              <p className="mt-1.5 font-mono text-[8px] uppercase tracking-[0.1em] text-paper2/70">Voting confirms · Mining seals</p>
            </div>
          </div>

          <div className="tally-card-flat tally-rise p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink">RECEIPTS</h2>
              <span className="tally-tag tally-tag-ink">{receipts.length} SAVED</span>
            </div>
            {receipts.length === 0 ? (
              <p className="mt-3 border border-dashed border-border bg-paper px-4 py-5 text-center font-mono text-[10px] leading-relaxed text-muted">
                No receipts yet — your first tap that clears the bar lands here.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {receipts.map((rc, i) => (
                  <div key={`${rc.round}-${rc.nonce}-${i}`} className="receipt-chip">
                    <span className="font-semibold text-accent">{rc.round != null ? `R${rc.round}` : "CLAIM"}</span>
                    <span className="text-muted">{stamp(rc.created_at)}</span>
                    <span className="font-semibold text-sage-ink">+{rc.reward} $PHY</span>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 font-mono text-[8px] leading-relaxed text-muted">
              Every ticket is checked on the server — nothing is trusted from the browser.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
