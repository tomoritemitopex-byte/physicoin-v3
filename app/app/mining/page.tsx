"use client";

import { useCallback, useEffect, useState } from "react";
import { WireBox } from "@/components/ui-test/WireBox";
import { DataReadout } from "@/components/ui-test/DataReadout";
import { IonButton } from "@/components/ui-test/IonButton";

type Round = {
  round: number;
  ends_in_secs: number;
  reward: number;
  leader: { score: number; ticket: string } | null;
  lattice_order: number;
  difficulty: number;
  status: string;
  prev_hash: string;
};
type Receipt = { round: number | null; reward: string; score: number; nonce: number; created_at: string };
type MiningStats = { accepted_proofs: number; total_rewards: string; best_score: number; rounds_won: number };

function shortHex(h: string | null, len = 16): string {
  if (!h) return "—";
  if (h === "GENESIS") return "GENESIS";
  const s = h.toLowerCase();
  return s.length <= len ? s : `${s.slice(0, 8)}…${s.slice(-6)}`;
}
function fullShort(h: string | null): string {
  if (!h) return "—";
  if (h === "GENESIS") return "GENESIS";
  return h.slice(0, 12) + "…" + h.slice(-8);
}

function maxScoreForOrder(n: number): number {
  return 4 * n * (n - 1) + n * n - 1;
}
function barCap(order: number): number {
  return Math.max(8, Math.floor(maxScoreForOrder(order) / 6));
}

const RING_R = 54;
const RING_C = 2 * Math.PI * RING_R;

export default function MiningPage() {
  const [uid, setUid] = useState<string | null>(null);
  const [session, setSession] = useState("");
  const [handle, setHandle] = useState("");
  const [round, setRound] = useState<Round | null>(null);
  const [balance, setBalance] = useState("0");
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [stats, setStats] = useState<MiningStats>({ accepted_proofs: 0, total_rewards: "0", best_score: 0, rounds_won: 0 });
  const [yourTicket, setYourTicket] = useState<string | null>(null);
  const [submits, setSubmits] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [message, setMessage] = useState("");
  const [msgKind, setMsgKind] = useState<"info" | "success" | "error">("info");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [bounce, setBounce] = useState(false);
  const [mineState, setMineState] = useState<"idle" | "working" | "success" | "error">("idle");

  const load = useCallback(
    async (id: string, token = session) => {
      setLoadError("");
      try {
        const [roundRes, dashRes] = await Promise.all([
          fetch("/api/mining?round=current", { cache: "no-store" }),
          fetch(`/api/mining?user_id=${encodeURIComponent(id)}`, {
            cache: "no-store",
            headers: { authorization: `Bearer ${token}` },
          }),
        ]);
        const current = await roundRes.json();
        const dash = await dashRes.json();
        if (!roundRes.ok || !current.ok) throw new Error("The round is resting — retry in a few seconds.");
        setRound(current);
        setSecondsLeft(current.ends_in_secs ?? 0);
        if (dash.ok) {
          setBalance(dash.balance ?? "0");
          setReceipts(dash.receipts ?? []);
          setStats(dash.stats ?? { accepted_proofs: 0, total_rewards: "0", best_score: 0, rounds_won: 0 });
          setYourTicket(dash.current_ticket ?? null);
          setSubmits(dash.submits_this_round ?? 0);
        }
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : "Could not sync.");
      } finally {
        setLoading(false);
      }
    },
    [session]
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem("physi_profile");
      const p = raw ? JSON.parse(raw) : null;
      const id = p?.id || null;
      const tok = localStorage.getItem("physi_session") || "";
      setUid(id);
      setSession(tok);
      setHandle(p?.nickname || "");
      if (id) load(id, tok).catch(() => undefined);
      else
        fetch("/api/mining?round=current", { cache: "no-store" })
          .then((r) => r.json())
          .then((c) => {
            if (c.ok) {
              setRound(c);
              setSecondsLeft(c.ends_in_secs ?? 0);
            } else setLoadError("The round is resting.");
          })
          .catch(() => setLoadError("Could not load the round."))
          .finally(() => setLoading(false));
    } catch {
      setLoading(false);
      setMessage("Create a handle on Profile to start.");
    }
  }, [load]);

  useEffect(() => {
    const iv = setInterval(() => {
      setSecondsLeft((v) => {
        if (v <= 1) {
          if (uid) load(uid).catch(() => undefined);
          else
            fetch("/api/mining?round=current", { cache: "no-store" })
              .then((r) => r.json())
              .then((c) => {
                if (c.ok) setRound(c);
              })
              .catch(() => {});
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [load, uid]);
  useEffect(() => {
    if (!uid || !session) return;
    const iv = setInterval(() => load(uid, session).catch(() => undefined), 15000);
    return () => clearInterval(iv);
  }, [load, uid, session]);

  async function mine() {
    if (!uid || !session) {
      setMsgKind("error");
      setMessage("Unlock your wallet on Profile first — we need your session to prove it's you.");
      return;
    }
    if (submits >= 25) {
      setMsgKind("error");
      setMessage("Cap hit — 25 entries per round. Your tickets are locked in, next round in " + secondsLeft + "s.");
      return;
    }
    setBusy(true);
    setMineState("working");
    setMsgKind("info");
    setMessage("Finding your best ticket…");
    try {
      const res = await fetch("/api/mining", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${session}` },
        body: JSON.stringify({ user_id: uid }),
      });
      const j = await res.json();
      if (!res.ok || !j.ok) {
        const code = j.code || "";
        if (code === "RATE_LIMITED") throw new Error("25/25 entries used this round — wait for the next round.");
        if (code === "BAD_PROOF" || code === "PROOF_BUDGET_EXHAUSTED" || j.message?.toLowerCase().includes("eligible")) {
          throw new Error("Not strong enough for this round — tap again, a new ticket is dealt each try.");
        }
        if (code === "ROUND_CLOSED") throw new Error("Round just closed — your next tap enters the fresh round.");
        if (code === "TOO_WEAK") throw new Error("Too weak for the bar — try again, luck resets every tap.");
        throw new Error(j.message || "No ticket this time — try again.");
      }
      setMineState("success");
      setMsgKind("success");
      setMessage(
        `Locked in for round ${j.round ?? round?.round ?? "—"} — ticket saved to your wallet. If it is the lowest when the round closes, your handle seals the block.`
      );
      setBounce(true);
      setTimeout(() => setBounce(false), 650);
      await load(uid);
    } catch (e) {
      setMineState("error");
      setMsgKind("error");
      setMessage(e instanceof Error ? e.message : "Mining failed. Retry when ready.");
    } finally {
      setBusy(false);
    }
  }

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  const canMine = Boolean(uid && session && round && !busy && submits < 25);
  const barPct = round ? Math.min(100, Math.max(6, Math.round((1 - round.difficulty / barCap(round.lattice_order)) * 100))) : 0;
  const ringPct = Math.min(1, Math.max(0, secondsLeft / 120));

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-[1120px] px-4 pb-20 pt-4 sm:px-6">
        {/* Title — quiet */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="kicker text-ion-primary">Mining</p>
            <h1 className="mt-1 font-display text-4xl leading-none tracking-tight text-plasma">
              One tap. <span className="text-plasma/40">Lowest wins.</span>
            </h1>
          </div>
          <IonButton tone="secondary" onClick={() => routerRefresh()} className="min-h-[40px]">
            Sync
          </IonButton>
        </div>

        {/* Visual hero: countdown ring + action */}
        <section className={`mt-6 grid gap-4 lg:grid-cols-[320px_1fr] ${bounce ? "mine-bounce" : ""}`}>
          <WireBox label={`Round ${loading ? "…" : round ? `#${round.round}` : "—"}`} tag={round?.status === "open" ? "Live" : loading ? "Syncing" : "Closed"} glow="primary" className="p-0">
            <div className="relative flex flex-col items-center justify-center px-5 pb-5 pt-4">
              <div className="relative h-[150px] w-[150px]">
                <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle cx="70" cy="70" r={RING_R} fill="none" stroke="rgba(27,38,53,0.9)" strokeWidth="2" />
                  <circle
                    cx="70"
                    cy="70"
                    r={RING_R}
                    fill="none"
                    stroke={secondsLeft <= 15 ? "#7000FF" : "#00F0FF"}
                    strokeWidth="2"
                    strokeLinecap="butt"
                    strokeDasharray={`${RING_C}`}
                    strokeDashoffset={`${RING_C * (1 - ringPct)}`}
                    className="transition-all duration-1000 ease-linear"
                    style={{ filter: secondsLeft <= 15 ? "drop-shadow(0 0 6px rgba(112,0,255,0.6))" : "drop-shadow(0 0 6px rgba(0,240,255,0.5))" }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-3xl font-bold tabular-nums leading-none text-plasma">
                    {minutes}:{seconds}
                  </span>
                  <span className="mt-2 font-mono text-[10px] tracking-[0.12em] text-plasma/40">
                    {submits}/25 entries
                  </span>
                </div>
              </div>
              <p className="mt-4 text-center font-mono text-[10px] leading-relaxed tracking-[0.06em] text-plasma/40">
                {secondsLeft <= 15 ? "Closing — tap now" : "Lower ticket wins at close"}
              </p>
            </div>
          </WireBox>

          <WireBox label="Action" tag={handle ? `@${handle}` : "No handle"} glow="primary" className="p-0">
            <div className="flex h-full flex-col justify-between gap-4 p-5">
              <div>
                <p className="text-sm leading-relaxed text-plasma/70">
                  We deal 64 tickets behind the tap and keep your best.{" "}
                  <span className="text-plasma">Lower ticket wins</span> when the round closes.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <DataReadout label="Your ticket" value={yourTicket ? `0x${shortHex(yourTicket, 14)}` : "—"} tone="primary" />
                  <DataReadout label="Leader" value={round?.leader?.ticket ? `0x${shortHex(round.leader.ticket, 14)}` : "—"} tone="plasma" />
                </div>
              </div>

              <div>
                {!uid ? (
                  <a href="/join" className="ion-btn w-full min-h-[52px] text-[13px]">
                    Create a handle to mine
                  </a>
                ) : !session ? (
                  <a href="/app/profile" className="ion-btn w-full min-h-[52px] text-[13px]">
                    Unlock your wallet
                  </a>
                ) : (
                  <IonButton
                    onClick={mine}
                    disabled={!canMine}
                    className={`w-full min-h-[52px] text-[13px] ${mineState === "success" ? "" : ""}`}
                  >
                    {busy ? "Dealing…" : loading ? "Syncing…" : submits >= 25 ? "Cap reached (25/25)" : "Mine this round"}
                  </IonButton>
                )}
                <p className="mt-2 text-center font-mono text-[10px] tracking-[0.08em] text-plasma/40">
                  {handle ? `@${handle}` : "No handle yet"} · {submits}/25 entries · 1 $PHY reward
                </p>
              </div>
            </div>
          </WireBox>
        </section>

        {/* Message */}
        <div
          className={`mt-4 border px-4 py-3 font-mono text-[11px] leading-relaxed ${
            msgKind === "success"
              ? "border-ion-primary/40 bg-ion-primary/5 text-ion-primary"
              : msgKind === "error"
                ? "border-ion-secondary/40 bg-ion-secondary/5 text-ion-secondary"
                : "border-wire text-plasma/50"
          }`}
          aria-live="polite"
        >
          {message || (round ? "Ready — one tap enters you. Lowest ticket at close takes the coin." : "Syncing the round…")}
          {mineState === "success" && (
            <a href="/live" className="mt-2 block text-ion-primary underline">
              watch it land on the chain →
            </a>
          )}
        </div>
        {loadError && (
          <div className="mt-3 flex items-center justify-between border border-ion-secondary/30 bg-ion-secondary/5 px-4 py-2 font-mono text-[11px] text-ion-secondary">
            <span>{loadError}</span>
            {uid && (
              <button onClick={() => load(uid)} className="underline">
                Retry
              </button>
            )}
          </div>
        )}

        {/* Readouts — visual-first grid */}
        <section className="mt-6 grid grid-cols-2 gap-px bg-wire lg:grid-cols-4">
          <div className="bg-void-lattice/80 p-5">
            <DataReadout label="Review bar" value={round ? round.difficulty : "—"} tone="primary" />
            <div className="mt-3 h-1 overflow-hidden bg-wire">
              <div className="h-full bg-ion-primary transition-all duration-700" style={{ width: `${barPct}%` }} />
            </div>
          </div>
          <div className="bg-void-lattice/80 p-5">
            <DataReadout label="Balance" value={Number(balance).toFixed(2)} unit="$PHY" tone="plasma" />
          </div>
          <div className="bg-void-lattice/80 p-5">
            <DataReadout label="Entries" value={stats.accepted_proofs} tone="plasma" />
          </div>
          <div className="bg-void-lattice/80 p-5">
            <DataReadout label="Wins" value={stats.rounds_won} tone="secondary" />
          </div>
        </section>

        {/* Chain link */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-wire pb-3">
          <p className="font-mono text-[10px] tracking-[0.08em] text-plasma/40">
            Last round code
          </p>
          <p className="truncate font-mono text-[11px] text-plasma/70" title={round?.prev_hash || undefined}>
            {round?.prev_hash ? shortHex(round.prev_hash, 22) : "GENESIS"}
          </p>
        </div>

        {/* Reward truth — visual-first, calm */}
        <section className="mt-6 border-l border-ion-primary/40 pl-4">
          <p className="font-mono text-[10px] tracking-[0.1em] text-plasma/40">Reward</p>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-plasma/80">
            Lowest ticket with reward eligibility pays{" "}
            <span className="text-plasma">1 $PHY</span>. Wallet cap{" "}
            <span className="text-plasma">10,000 $PHY</span>. Invited wins pay the inviter{" "}
            <span className="text-plasma">0.5 $PHY</span> when actually paid. No XP, streak, difficulty, bar, or session bonus changes payout. A ticket is not a win.
          </p>
        </section>

        {/* Receipts */}
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg tracking-tight text-plasma">Receipts</h2>
            <span className="font-mono text-[10px] tracking-[0.08em] text-plasma/40">{receipts.length} saved</span>
          </div>
          {receipts.length ? (
            <div className="mt-3 divide-y divide-wire border-y border-wire">
              {receipts.map((r, i) => (
                <div key={`${r.created_at}-${i}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-2.5 font-mono text-[11px]">
                  <span className="text-ion-primary">{r.round ? `R${r.round}` : "CLAIM"}</span>
                  <span className="truncate text-plasma/40">
                    entry {r.nonce} · score {r.score}
                  </span>
                  <span className="text-plasma/70">+{r.reward} $PHY</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 border border-dashed border-wire px-4 py-8 text-center font-mono text-[11px] text-plasma/40">
              No receipts yet — your first ticket that clears the bar lands here.
            </p>
          )}
        </section>

        <p className="mt-8 text-center font-mono text-[10px] tracking-[0.08em] text-plasma/30">
          Every ticket is checked on the server — nothing is trusted from the browser.
        </p>
      </main>
    </div>
  );
}

function routerRefresh() {
  if (typeof window !== "undefined") window.location.reload();
}
