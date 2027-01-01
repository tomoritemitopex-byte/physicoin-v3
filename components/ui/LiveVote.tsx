"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type LiveEvent = {
  id: string;
  title: string;
  venue: string;
  event_date: string;
  event_time: string;
  severity: string | null;
  required_points: string | number;
};

function explain(j: any, status: number): string {
  const code = String(j?.code || "");
  if (code === "NO_TOKEN" || status === 401) return "Unlock your wallet on Profile, then come back.";
  if (code === "NOT_YOURS" || status === 403) return "This session can't vote as that wallet.";
  if (code === "SELF_VOUCH") return "That's your own post — let a classmate confirm it.";
  if (code === "UNKNOWN_EVENT") return "That change just closed. Pull to refresh.";
  return String(j?.message || "Vote didn't go through — tap again.");
}

function clock(t: string | null | undefined): string {
  const s = String(t || "").slice(0, 5);
  if (!/^\d\d:\d\d$/.test(s)) return "";
  const h = Number(s.slice(0, 2));
  const m = s.slice(3);
  return `${h % 12 === 0 ? 12 : h % 12}:${m}${h < 12 ? "am" : "pm"}`;
}

export default function LiveVote({
  event,
  tally,
  roundNumber,
}: {
  event: LiveEvent;
  tally: { yes: number; no: number; required: number; status: string };
  roundNumber: number | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"YES" | "NO" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [live, setLive] = useState<{ yes: number; no: number; required: number; status: string } | null>(null);
  const [drop, setDrop] = useState<{ v: "YES" | "NO"; weight: number; id: number } | null>(null);
  const cur = live ?? tally;

  const required = Math.max(1, Number(cur.required) || 8);
  const yes = Number(cur.yes) || 0;
  const no = Number(cur.no) || 0;
  const pct = Math.min(100, Math.round((yes / required) * 100));
  const done = cur.status === "verified" || yes >= required;

  async function vote(v: "YES" | "NO") {
    setBusy(v);
    setMsg(null);
    try {
      let profile: any = null;
      try {
        profile = JSON.parse(localStorage.getItem("physi_profile") || "null");
      } catch {}
      const token = localStorage.getItem("physi_session");
      if (!profile?.id) {
        setMsg("Create your handle first — then your vote counts.");
        return;
      }
      if (!token) {
        setMsg("Unlock your wallet on Profile, then come back.");
        return;
      }
      const r = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ verifier_id: profile.id, event_id: event.id, vote: v }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok !== false) {
        const newYes = Number(j.yes ?? yes);
        const newNo = Number(j.no ?? no);
        const newReq = Math.max(1, Number(j.required ?? required));
        const gained = Math.max(0, v === "YES" ? newYes - yes : newNo - no);
        setLive({ yes: newYes, no: newNo, required: newReq, status: j.promoted ? "verified" : String(j.status ?? cur.status) });
        setDrop({ v, weight: gained, id: Date.now() });
        setTimeout(() => setDrop(null), 1500);
        if (j.promoted) {
          setConfirmed(true);
          setTimeout(() => router.refresh(), 3500);
        } else {
          setMsg(v === "YES" ? "Counted — weight recorded." : "Counted.");
          router.refresh();
        }
      } else {
        setMsg(explain(j, r.status));
      }
    } catch {
      setMsg("Network hiccup — tap again.");
    } finally {
      setBusy(null);
    }
  }

  if (confirmed) {
    return (
      <div className="tally-card tally-rise mt-6 p-6 text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full border-2 border-white/50 bg-sage text-[#031018] shadow-[0_0_36px_rgba(103,245,198,.45)]">
          <span className="font-display text-3xl font-extrabold">✓</span>
        </div>
        <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.16em] text-sage-ink">QUORUM REACHED</p>
        <h2 className="mt-1 font-display text-3xl font-bold text-ink">CONFIRMED.</h2>
        <p className="mx-auto mt-2 max-w-[36ch] text-sm leading-relaxed text-muted">
          <span className="font-semibold text-ink">{event.title}</span> has enough real weight. It now waits for a mine
          to seal it into a block.
        </p>
        <button onClick={() => router.push("/app/mining")} className="tally-btn mt-5 w-full">
          MINE THE SEAL →
        </button>
      </div>
    );
  }

  return (
    <div className="tally-card tally-rise mt-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`tally-tag ${done ? "tally-tag-sage" : "tally-tag-oxide"}`}>
          {done ? "CONFIRMED" : "PENDING NOTICE"}
        </span>
        {roundNumber != null && (
          <span className="font-mono text-[9px] tracking-[0.06em] text-muted">ROUND {roundNumber} · LIVE</span>
        )}
      </div>

      <h2 className="mt-3 break-words font-display text-[26px] font-bold leading-[1.02] text-ink sm:text-[36px]">
        {event.title}
      </h2>
      <p className="mt-2 font-mono text-[10px] leading-relaxed text-muted">
        {event.venue}
        {clock(event.event_time) ? ` · ${clock(event.event_time)}` : ""}
      </p>

      <hr className="tally-rule my-4" />

      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">WEIGHTED QUORUM</p>
      <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">YES WEIGHT</p>
          <p className="mt-1 font-display text-[48px] font-bold leading-[0.9] text-accent sm:text-[56px]">{yes}</p>
          <p className="font-mono text-[9px] text-muted">quorum {required}</p>
        </div>
        <div className="min-w-[150px] flex-1">
          <div className="flex items-center justify-between gap-2 font-mono text-[9px] text-muted">
            <span>{pct}% of quorum</span>
            <span>{Math.max(0, required - yes)} more weight needed</span>
          </div>
          <div className="vote-ledger-track mt-2 h-3 border border-ink bg-paper2 p-[2px]">
            {drop && (
              <div key={drop.id} className={`vote-weight ${drop.v === "NO" ? "is-no" : ""}`} aria-hidden="true">
                <span>{drop.weight > 0 ? `+${drop.weight}` : drop.v}</span>
                <span>{drop.v} weight</span>
              </div>
            )}
            <div className="vote-bar-glow h-full transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="text-right">
          <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">NO WEIGHT</p>
          <p className="mt-1 font-display text-[38px] font-bold leading-[0.9] text-primary sm:text-[44px]">{no}</p>
        </div>
      </div>

      {!done ? (
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button onClick={() => vote("YES")} disabled={busy !== null} className="tally-btn w-full sm:w-auto sm:flex-1">
            {busy === "YES" ? "COUNTING…" : "VOTE YES · ADD MY WEIGHT"}
          </button>
          <button
            onClick={() => vote("NO")}
            disabled={busy !== null}
            className="tally-btn tally-btn-secondary w-full sm:w-[120px]"
          >
            {busy === "NO" ? "…" : "NO"}
          </button>
        </div>
      ) : (
        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.08em] text-sage-ink">
          Change confirmed. Awaiting block seal.
        </p>
      )}

      {msg && (
        <p role="status" aria-live="polite" className="mt-3 border border-ink bg-paper px-3 py-2 font-mono text-[10px] leading-relaxed text-ink">
          {msg}
        </p>
      )}

      <p className="mt-3 font-mono text-[9px] leading-relaxed text-muted">
        Voting confirms. Mining only seals what is already confirmed.
      </p>
    </div>
  );
}
