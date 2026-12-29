"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { WireBox } from "@/components/ui-test/WireBox";
import { IonButton } from "@/components/ui-test/IonButton";
import { DataReadout } from "@/components/ui-test/DataReadout";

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
  const [sealed, setSealed] = useState(false);

  const required = Math.max(1, Number(tally.required) || 8);
  const yes = Number(tally.yes) || 0;
  const pct = Math.min(100, Math.round((yes / required) * 100));
  const done = tally.status === "verified" || yes >= required;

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
        if (j.promoted) {
          setSealed(true);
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

  if (sealed) {
    return (
      <WireBox label="Event State" tag="Sealed" glow="secondary" className="mt-6 text-center py-10">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-ion-primary/20 bg-ion-primary/5 text-ion-primary shadow-[0_0_20px_rgba(0,240,255,0.2)]">
          <span className="text-3xl font-display">✓</span>
        </div>
        <h2 className="font-display text-3xl tracking-tight text-plasma">Sealed.</h2>
        <p className="mx-auto mt-3 max-w-[32ch] font-mono text-xs tracking-[0.02em] text-plasma/50">
          Quorum reached on <span className="text-ion-primary">{event.venue}</span>.
        </p>
        <button 
          onClick={() => router.push('/live')}
          className="ion-btn mt-6 w-full"
        >
          Watch it land →
        </button>
      </WireBox>
    );
  }

  return (
    <WireBox label="Active Advisory" tag={done ? "Confirmed" : "Pending"} glow={done ? "secondary" : "primary"} className="mt-6 p-0">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display break-words text-2xl leading-tight text-plasma">{event.venue}</p>
            <p className="mt-1 truncate font-mono text-[11px] tracking-[0.02em] text-plasma/50">{event.title}</p>
          </div>
          <div className={`shrink-0 border px-2 py-1 font-mono text-[10px] ${
            done ? "border-ion-primary/30 bg-ion-primary/10 text-ion-primary" : "border-ion-secondary/30 bg-ion-secondary/10 text-ion-secondary"
          }`}>
            {done ? "Verified" : "Pending"}
          </div>
        </div>

        <div className="mt-6 space-y-4">
          <div className="flex items-end justify-between">
            <DataReadout label="Weight" value={yes} unit={`/${required}`} tone="primary" />
            <span className="font-mono text-[10px] tracking-[0.04em] text-plasma/35">
              {pct}% Quorum
            </span>
          </div>
          
          <div className="relative h-1 w-full overflow-hidden bg-wire">
            <div 
              className={`h-full transition-all duration-700 ease-out ${done ? "bg-ion-primary" : "bg-ion-secondary"}`} 
              style={{ width: `${pct}%` }} 
            />
          </div>
        </div>

        {!done ? (
          <div className="mt-8 flex gap-3">
            <IonButton 
              className="flex-1" 
              onClick={() => vote("YES")} 
              disabled={busy !== null}
            >
              {busy === "YES" ? "..." : "YES"}
            </IonButton>
            <IonButton 
              tone="secondary" 
              className="flex-1" 
              onClick={() => vote("NO")} 
              disabled={busy !== null}
            >
              {busy === "NO" ? "..." : "NO"}
            </IonButton>
          </div>
        ) : (
          <div className="mt-4 py-2 text-center font-mono text-[10px] tracking-[0.06em] text-ion-primary animate-pulse">
            Change confirmed. Awaiting block seal.
          </div>
        )}

        {msg && (
          <div className="mt-4 py-2 text-center font-mono text-[10px] tracking-[0.06em] text-ion-secondary animate-flicker">
            {msg}
          </div>
        )}
      </div>
    </WireBox>
  );
}
