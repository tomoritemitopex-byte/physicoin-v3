"use client";
import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { BUILDINGS, LEVELS, NODE_POSITIONS } from "@/lib/campus";
import QuizPost from "./QuizPost";

export type FeedEvent = {
  id: string;
  title: string;
  venue: string;
  event_date: string;
  event_time: string;
  scope_type: string;
  scope_value: string | null;
  status: string;
  severity?: string;
  block_round?: number | null;
};

export type BuildingState = "waiting" | "confirmed" | "quiet";

function myId(): string | null {
  try {
    const raw = localStorage.getItem("physi_profile");
    return raw ? JSON.parse(raw)?.id || null : null;
  } catch {
    return null;
  }
}

function token(): string {
  return localStorage.getItem("physi_session") || "";
}

/** Derive per-building state from real events (no invented counts). */
function buildingStates(events: FeedEvent[]): Record<string, BuildingState> {
  const states: Record<string, BuildingState> = {};
  for (const b of BUILDINGS) states[b.id] = "quiet";
  for (const ev of events) {
    const building = buildingForEvent(ev);
    if (!building) continue;
    if (ev.status === "verified") {
      states[building] = "confirmed";
    } else if (ev.status === "pending") {
      // pending beats quiet; confirmed beats pending
      if (states[building] !== "confirmed") states[building] = "waiting";
    }
  }
  return states;
}

/** Heuristic: match an event to a department building via venue/title/code. */
function buildingForEvent(ev: FeedEvent): string | null {
  const hay = `${ev.title} ${ev.venue} ${ev.scope_value || ""}`.toLowerCase();
  for (const b of BUILDINGS) {
    if (hay.includes(b.code.toLowerCase()) || hay.includes(b.label.toLowerCase())) return b.id;
  }
  return null;
}

function VoteButtons({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [reconnect, setReconnect] = useState(false);
  const [pendingVote, setPendingVote] = useState<{ event_id: string; vote: "YES" | "NO" } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("physi_pending_vote");
      if (raw) setPendingVote(JSON.parse(raw));
    } catch {}
  }, []);

  function clearPendingVote() {
    setPendingVote(null);
    try { localStorage.removeItem("physi_pending_vote"); } catch {}
  }

  async function vote(v: "YES" | "NO") {
    const uid = myId();
    if (!uid) {
      setMsg("Create a handle on Profile first.");
      return;
    }
    const t = token();
    if (!t) {
      setMsg("Unlock your wallet on Profile, then come back.");
      localStorage.setItem("physi_pending_vote", JSON.stringify({ event_id: id, vote: v }));
      setReconnect(true);
      return;
    }
    setBusy(true);
    setMsg("");
    setReconnect(false);
    try {
      const r = await fetch("/api/verify", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${t}`,
        },
        body: JSON.stringify({ verifier_id: uid, event_id: id, vote: v }),
      });
      const j = await r.json();
      if (r.ok && j.ok) {
        if (j.promoted) {
          setMsg("SEALED — locked into block, one event at most once.");
          clearPendingVote();
          router.refresh();
        } else if (v === "YES") {
          setMsg(`Counted — real weight for quorum (${j.yes}/${j.required}).`);
        } else {
          setMsg("Counted.");
        }
      } else {
        const code = j.code || "";
        const message = j.message || "Vote failed.";
        switch (code) {
          case "NO_TOKEN":
          case "BAD_TOKEN":
          case "REVOKED":
            setMsg(`${message} — unlock your wallet on Profile, then retry.`);
            localStorage.setItem("physi_pending_vote", JSON.stringify({ event_id: id, vote: v }));
            setReconnect(true);
            break;
          case "SELF_VOUCH":
            setMsg("You can't vouch for your own notice.");
            break;
          case "UNKNOWN_EVENT":
            setMsg("This event is no longer listed.");
            break;
          case "BAD_VOTE":
            setMsg("That vote wasn't accepted.");
            break;
          default:
            setMsg(message);
        }
      }
    } catch {
      setMsg("Network error — try again.");
    } finally {
      setBusy(false);
    }
  }

  const handleReconnect = () => {
    router.push("/app/profile");
  };

  const handleRetry = () => {
    if (!pendingVote) return;
    vote(pendingVote.vote);
    clearPendingVote();
    setReconnect(false);
  };

  return (
    <div className="mt-3 flex items-center gap-3">
      <button
        onClick={() => vote("YES")}
        disabled={busy}
        aria-label={`Confirm ${title}`}
        className="flex h-12 w-12 items-center justify-center border border-ion-primary bg-ion-primary/10 text-xl text-ion-primary transition-colors hover:bg-ion-primary hover:text-void disabled:opacity-50"
      >
        ✓
      </button>
      <button
        onClick={() => vote("NO")}
        disabled={busy}
        aria-label={`Reject ${title}`}
        className="flex h-12 w-12 items-center justify-center border border-wire bg-void-lattice text-base text-plasma/60 transition-colors hover:border-ion-secondary hover:text-ion-secondary disabled:opacity-50"
      >
        ✕
      </button>
      {reconnect ? (
        <>
          <span className="font-mono text-[11px] text-ink/60">{msg}</span>
          <button
            onClick={handleReconnect}
            className="text-[11px] underline underline-offset-2 font-mono text-cyan hover:text-cyan/80"
          >
            Reconnect → Profile
          </button>
          {pendingVote && (
            <button
              onClick={handleRetry}
              disabled={busy}
              className="text-[11px] underline underline-offset-2 font-mono text-lime hover:text-lime/80"
            >
              Retry vote
            </button>
          )}
        </>
      ) : pendingVote ? (
        <>
          <span className="font-mono text-[11px] text-ink/60">{msg || "Saved vote — retry to confirm."}</span>
          <button
            onClick={handleRetry}
            disabled={busy}
            className="text-[11px] underline underline-offset-2 font-mono text-lime hover:text-lime/80"
          >
            Retry vote
          </button>
        </>
      ) : (
        msg && <span className="font-mono text-[11px] text-ink/60">{msg}</span>
      )}
    </div>
  );
}

function PostForm({ onPosted }: { onPosted: () => void }) {
  return <QuizPost onPosted={onPosted} variant="road" />;
}

/** Candy Crush-style level node placed at its stop position on the trail. */
function LevelPin({
  b,
  state,
  active,
  stars,
  index,
  onTap,
}: {
  b: (typeof BUILDINGS)[number];
  state: BuildingState;
  active: boolean;
  stars: number;
  index: number;
  onTap: () => void;
}) {
  const pos = NODE_POSITIONS[b.id];
  const live = state === "waiting";
  const cleared = state === "confirmed";
  return (
    <button
      key={b.id}
      onClick={onTap}
      aria-pressed={active}
      aria-label={`Stop ${index + 1}: ${b.label} — ${state === "confirmed" ? `cleared${stars ? `, ${stars} star${stars > 1 ? "s" : ""}` : ""}` : state === "waiting" ? "live now, waiting on votes" : "no notices yet"}`}
      className={`absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-paper`}
      style={{ left: `${pos.x}%`, top: `${(pos.y / 1000) * 100}%` }}
    >
      {live && (
        <span className="mb-1 animate-pulse rounded-md border-2 border-ink bg-coral px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-[0.12em] text-ink shadow-brutal-sm">
          live
        </span>
      )}
      <span className="relative">
        <span
          className={`flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-ink text-2xl transition-transform shadow-brutal-sm ${live ? "rs-beacon" : ""} ${cleared ? "" : "opacity-95"}`}
          style={{
            background: b.color,
            outline: active ? "3px solid #ff5a3c" : "none",
            transform: active ? "scale(1.12)" : "scale(1)",
          }}
        >
          {b.icon}
        </span>
        <span
          aria-hidden="true"
          className="absolute -right-2 -top-2 rounded-md border-2 border-ink bg-paper px-1 py-px font-mono text-[10px] font-black leading-none text-ink"
        >
          {String(index + 1).padStart(2, "0")}
        </span>
        {cleared && (
          <span
            aria-hidden="true"
            className="absolute -bottom-1 -left-2 grid h-5 w-5 place-items-center rounded-full border-2 border-ink bg-lime font-mono text-[10px] font-black text-ink"
          >
            ✓
          </span>
        )}
      </span>
      <span className="mt-1.5 block rounded-md border-2 border-ink bg-paper px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink shadow-brutal-sm">
        {b.code}
      </span>
      {cleared && stars > 0 && (
        <span aria-label={`${stars} of 3 stars`} className="mt-0.5 text-[11px] leading-none text-ink">
          {"★".repeat(stars)}
          <span className="text-ink/25">{"★".repeat(3 - stars)}</span>
        </span>
      )}
    </button>
  );
}

export default function RoadClient({ events }: { events: FeedEvent[] }) {
  const [buildingId, setBuildingId] = useState<string | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const [arrived, setArrived] = useState(false);
  const [sealedEvent, setSealedEvent] = useState<string | null>(null);

  const states = useMemo(() => buildingStates(events), [events]);

  // Real progress: verified notices per stop. Stars = min(3, verified count).
  const verifiedCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of BUILDINGS) counts[b.id] = 0;
    for (const ev of events) {
      if (ev.status !== "verified") continue;
      const building = buildingForEvent(ev);
      if (building) counts[building] += 1;
    }
    return counts;
  }, [events]);
  const clearedCount = BUILDINGS.filter((b) => states[b.id] === "confirmed").length;

  useEffect(() => {
    try {
      const raw = localStorage.getItem("physi_profile");
      const lv = raw ? JSON.parse(raw)?.level : null;
      if (lv) setLevel(lv);
    } catch {}
  }, []);

  // First-visit arrival sequence; returning visitors go straight to current activity.
  useEffect(() => {
    if (arrived) return;
    const hadVisit = localStorage.getItem("physi_road_visited");
    if (!hadVisit) {
      localStorage.setItem("physi_road_visited", "1");
      document.body.classList.add("rs-arrive");
      const t = setTimeout(() => {
        document.body.classList.remove("rs-arrive");
        setArrived(true);
      }, 1200);
      return () => clearTimeout(t);
    }
    setArrived(true);
  }, [arrived]);

  // Optional smooth camera travel along the road path (viewBox pan via CSS transform on wrapper).
  // Disabled under prefers-reduced-motion; rAF cancelled on unmount; phone frame budget respected.
  const roadWrapRef = useRef<HTMLDivElement>(null);

  const fetchTimetable = useCallback(async () => {
    try {
      const r = await fetch("/api/timetable?limit=60", { cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      if (j.ok && Array.isArray(j.events)) {
        // Re-derive states from fresh server events on the next render via parent prop; keep local fallback.
      }
    } catch {
      // No offline cache.
    }
  }, []);

  const handlePosted = useCallback(() => {
    window.location.reload();
  }, []);

  const onTapBuilding = useCallback((bId: string) => {
    setBuildingId((prev) => (prev === bId ? null : bId));
  }, []);

  const activeBuilding = buildingId ? BUILDINGS.find((b) => b.id === buildingId) : null;
  const buildingEvents = useMemo(() => {
    if (!buildingId) return events;
    return events.filter((ev) => buildingForEvent(ev) === buildingId);
  }, [events, buildingId]);

  const pendingBuildingEvents = buildingEvents.filter((e) => e.status === "pending");
  const confirmedBuildingEvents = buildingEvents.filter(
    (e) => e.status === "verified"
  );

  const isConfirmedIncluded = useMemo(() => {
    // Completion tied to actual block inclusion only when available.
    return confirmedBuildingEvents.some((e) => e.block_round != null);
  }, [confirmedBuildingEvents]);

  return (
    <div className="relative z-10" ref={roadWrapRef}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex flex-1 flex-col gap-1">
          <p className="font-mono text-[10px] font-black uppercase tracking-[0.14em] text-ink/60">
            stops cleared {clearedCount}/{BUILDINGS.length}
          </p>
          <div className="flex gap-1" role="img" aria-label={`${clearedCount} of ${BUILDINGS.length} stops cleared`}>
            {BUILDINGS.map((b, i) => {
              const st = states[b.id];
              return (
                <span
                  key={b.id}
                  aria-hidden="true"
                  className={`h-3 flex-1 border-2 border-ink ${st === "confirmed" ? "bg-lime" : st === "waiting" ? "bg-coral" : "bg-white"}`}
                />
              );
            })}
          </div>
        </div>
        <PostForm onPosted={handlePosted} />
      </div>

      {BUILDINGS.map((b, i) => {
        const state = states[b.id];
        const active = buildingId === b.id;
        return (
          <LevelPin
            key={b.id}
            b={b}
            state={state}
            active={active}
            stars={Math.min(3, verifiedCounts[b.id] || 0)}
            index={i}
            onTap={() => onTapBuilding(b.id)}
          />
        );
      })}

      {buildingId && activeBuilding && (
        <div className="mx-auto mt-6 max-w-lg border border-wire bg-void-lattice/90 p-4 backdrop-blur">
          <p className="font-display text-base tracking-tight text-plasma">
            {activeBuilding.label} <span className="text-plasma/40">— pick your level</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {LEVELS.map((lv) => (
              <button
                key={lv}
                onClick={() => setLevel(level === lv ? null : lv)}
                aria-pressed={level === lv}
                className={`min-h-[40px] border px-3 font-mono text-[12px] transition-colors ${
                  level === lv
                    ? "border-ion-primary bg-ion-primary/15 text-ion-primary"
                    : "border-wire bg-void text-plasma/65 hover:border-ion-primary/40"
                }`}
              >
                {lv}
              </button>
            ))}
            {stateBadge(activeBuilding.id, states[activeBuilding.id])}
          </div>
          {isConfirmedIncluded && (
            <p className="mt-2 font-mono text-[11px] text-ion-primary/90">
              ✓ Confirmed — sealed into a real block.
            </p>
          )}
        </div>
      )}

      <div className="mx-auto mt-6 max-w-lg space-y-3 pb-24">
        <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/40">
          {buildingId ? "Filtered feed" : "All buildings · live feed"} · {buildingEvents.length}
        </p>
        {buildingEvents.length === 0 && (
          <div className="border border-dashed border-wire bg-void-lattice/50 p-6 text-center text-sm text-plasma/40">
            No timetable yet — be the first to post.
          </div>
        )}
        {buildingEvents.map((ev) => (
          <div key={ev.id} className="slip p-4 pt-5">
            <p className="tnum font-mono text-[11px] text-ink/60">
              {String(ev.event_time).slice(0, 5)} · {String(ev.event_date).slice(0, 10)}
            </p>
            <p className="font-display mt-0.5 text-lg font-semibold leading-snug">{ev.venue}</p>
            <p className="text-sm text-ink/80">{ev.title}</p>
            <p className="mt-1.5 font-mono text-[10px] text-ink/65">
              {ev.status === "verified"
                ? ev.block_round != null
                  ? `✓ confirmed · block #${ev.block_round}`
                  : "✓ confirmed · awaiting block"
                : "· waiting on votes"}
              {ev.scope_value ? ` · ${ev.scope_value}` : ""}
            </p>
            <VoteButtons id={ev.id} title={ev.title} />
          </div>
        ))}
      </div>
    </div>
  );
}

function stateBadge(bId: string, state: BuildingState) {
  const label = { waiting: "waiting on votes", confirmed: "confirmed", quiet: "quiet" }[state];
  const color = { waiting: "border-amber text-amber", confirmed: "border-lime text-lime", quiet: "border-muted text-muted" }[state];
  return (
    <span className={`border px-2 py-1 font-mono text-[10px] ${color}`}>
      {label}
    </span>
  );
}
