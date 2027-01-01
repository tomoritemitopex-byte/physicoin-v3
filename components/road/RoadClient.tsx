"use client";
import { useEffect, useMemo, useState, useCallback, type CSSProperties } from "react";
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

function buildingForEvent(ev: FeedEvent): string | null {
  const hay = `${ev.title} ${ev.venue} ${ev.scope_value || ""}`.toLowerCase();
  for (const b of BUILDINGS) {
    if (hay.includes(b.code.toLowerCase()) || hay.includes(b.label.toLowerCase())) return b.id;
  }
  return null;
}

function buildingStates(events: FeedEvent[]): Record<string, BuildingState> {
  const states: Record<string, BuildingState> = {};
  for (const b of BUILDINGS) states[b.id] = "quiet";
  for (const ev of events) {
    const building = buildingForEvent(ev);
    if (!building) continue;
    if (ev.status === "verified") states[building] = "confirmed";
    else if (ev.status === "pending" && states[building] !== "confirmed") states[building] = "waiting";
  }
  return states;
}

function clock(t: string | null | undefined): string {
  const s = String(t || "").slice(0, 5);
  if (!/^\d\d:\d\d$/.test(s)) return "";
  const h = Number(s.slice(0, 2));
  const m = s.slice(3);
  return `${h % 12 === 0 ? 12 : h % 12}:${m}${h < 12 ? "am" : "pm"}`;
}

function PostForm({ onPosted }: { onPosted: () => void }) {
  return <QuizPost onPosted={onPosted} variant="road" />;
}

function roadPathPx(): string {
  const pts = BUILDINGS.map((b) => NODE_POSITIONS[b.id]).filter(Boolean) as { x: number; y: number }[];
  const out = pts
    .slice()
    .sort((a, b) => a.y - b.y)
    .map((p) => ({ x: (p.x / 100) * 884, y: (p.y / 1000) * 650 }));
  if (!out.length) return "";
  let d = `M ${out[0].x} ${out[0].y}`;
  for (let i = 1; i < out.length; i++) {
    const prev = out[i - 1];
    const cur = out[i];
    const cpx = (prev.x + cur.x) / 2;
    d += ` C ${cpx} ${prev.y}, ${cpx} ${cur.y}, ${cur.x} ${cur.y}`;
  }
  return d;
}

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
      onClick={onTap}
      aria-pressed={active}
      aria-label={`Stop ${index + 1}: ${b.label} — ${
        cleared ? `cleared${stars ? `, ${stars} star${stars > 1 ? "s" : ""}` : ""}` : live ? "live now, waiting on votes" : "no notices yet"
      }`}
      className="tally-pin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      style={{ left: `${pos.x}%`, top: `${(pos.y / 1000) * 100}%`, "--z": live ? "64px" : cleared ? "32px" : `${index * 3}px` } as CSSProperties}
    >
      {live && active && <span aria-hidden="true" className="tally-pin-ring" />}
      <span
        className="tally-pin-dot"
        style={{
          background: cleared ? "#67F5C6" : live ? "#FFB454" : "#0B1424",
          color: live ? "#031018" : cleared ? "#031018" : "#E8F6FF",
        }}
      >
        {String(index + 1).padStart(2, "0")}
      </span>
      <span className={`tally-pin-label ${live ? "!text-primary" : ""}`}>
        {b.code}
        {cleared && stars > 0 ? ` ${"★".repeat(stars)}` : live ? " · LIVE" : ""}
      </span>
    </button>
  );
}

function RoadNotice({ ev, onChanged }: { ev: FeedEvent; onChanged: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"YES" | "NO" | null>(null);
  const [msg, setMsg] = useState("");
  const [tally, setTally] = useState<{ yes: number; no: number; required: number; status: string } | null>(null);
  const pending = ev.status === "pending";

  const loadTally = useCallback(async () => {
    if (!pending) return;
    try {
      const r = await fetch(`/api/verify?event_id=${encodeURIComponent(ev.id)}`, { cache: "no-store" });
      const j = await r.json();
      if (j?.ok) {
        setTally({
          yes: Number(j.yes) || 0,
          no: Number(j.no) || 0,
          required: Number(j.required) || 1,
          status: String(j.status || "pending"),
        });
      }
    } catch {}
  }, [ev.id, pending]);

  useEffect(() => {
    loadTally();
  }, [loadTally]);

  async function vote(v: "YES" | "NO") {
    const uid = myId();
    if (!uid) {
      setMsg("Create a handle on Profile first.");
      return;
    }
    const t = token();
    if (!t) {
      setMsg("Unlock your wallet on Profile, then come back.");
      return;
    }
    setBusy(v);
    setMsg("");
    try {
      const r = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${t}` },
        body: JSON.stringify({ verifier_id: uid, event_id: ev.id, vote: v }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok !== false) {
        if (j.promoted) setMsg("CONFIRMED — quorum reached. A mine can now seal it.");
        else setMsg(v === "YES" ? "Counted — real weight recorded." : "Counted.");
        await loadTally();
        router.refresh();
        onChanged();
      } else if (j.code === "SELF_VOUCH") {
        setMsg("You can't vouch for your own notice.");
      } else if (j.code === "NO_TOKEN" || j.code === "BAD_TOKEN" || j.code === "REVOKED") {
        setMsg("Unlock your wallet on Profile, then retry.");
      } else if (j.code === "UNKNOWN_EVENT") {
        setMsg("This event is no longer listed.");
      } else {
        setMsg(String(j.message || "Vote failed."));
      }
    } catch {
      setMsg("Network error — try again.");
    } finally {
      setBusy(null);
    }
  }

  if (!pending) {
    return (
      <div className="tally-card-flat p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-sage-ink">✓ CONFIRMED</span>
          <span className="font-mono text-[9px] text-muted">
            {ev.block_round != null ? `SEALED · BLOCK #${ev.block_round}` : "AWAITING BLOCK"}
          </span>
        </div>
        <p className="mt-1.5 font-display text-[18px] font-semibold leading-[1.12] text-ink">{ev.title}</p>
        <p className="mt-1 font-mono text-[9px] leading-relaxed text-muted">
          {ev.venue}
          {clock(ev.event_time) ? ` · ${clock(ev.event_time)}` : ""}
          {ev.scope_value ? ` · ${ev.scope_value}` : ""}
        </p>
      </div>
    );
  }

  const required = Math.max(1, tally?.required ?? 1);
  const yes = tally?.yes ?? 0;
  const pct = Math.min(100, Math.round((yes / required) * 100));

  return (
    <div className="tally-card-flat p-3.5">
      <div className="flex items-start justify-between gap-2">
        <p className="font-display text-[18px] font-semibold leading-[1.12] text-ink">{ev.title}</p>
        <span className="tally-tag tally-tag-oxide shrink-0">PENDING</span>
      </div>
      <p className="mt-1 font-mono text-[9px] leading-relaxed text-muted">
        {ev.venue}
        {clock(ev.event_time) ? ` · ${clock(ev.event_time)}` : ""}
        {ev.scope_value ? ` · ${ev.scope_value}` : ""}
      </p>
      {tally && (
        <div className="mt-3">
          <div className="flex items-center justify-between font-mono text-[9px] text-muted">
            <span>YES WEIGHT {yes}</span>
            <span className="font-semibold text-primary">
              {yes} / {required} QUORUM
            </span>
          </div>
          <div className="mt-1.5 h-2.5 border border-ink bg-paper2 p-[1px]">
            <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 font-mono text-[9px] text-muted">
            {Math.max(0, required - yes)} more weight confirms it.
          </p>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => vote("YES")} disabled={busy !== null} className="tally-btn min-h-[40px] flex-1 px-3">
          {busy === "YES" ? "COUNTING…" : "VOTE YES"}
        </button>
        <button onClick={() => vote("NO")} disabled={busy !== null} className="tally-btn tally-btn-secondary min-h-[40px] px-4">
          {busy === "NO" ? "…" : "NO"}
        </button>
      </div>
      {msg && (
        <p role="status" aria-live="polite" className="mt-2 border border-ink bg-paper px-2 py-1.5 font-mono text-[9px] leading-relaxed text-ink">
          {msg}
        </p>
      )}
    </div>
  );
}

export default function RoadClient({ events }: { events: FeedEvent[] }) {
  const states = useMemo(() => buildingStates(events), [events]);
  const defaultId = useMemo(() => {
    const waiting = BUILDINGS.find((b) => states[b.id] === "waiting");
    return (waiting || BUILDINGS[0]).id;
  }, [states]);
  const [buildingId, setBuildingId] = useState<string>(defaultId);
  const [level, setLevel] = useState<string | null>(null);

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

  const handlePosted = useCallback(() => window.location.reload(), []);
  const activeBuilding = BUILDINGS.find((b) => b.id === buildingId) || BUILDINGS[0];
  const buildingEvents = useMemo(() => events.filter((ev) => buildingForEvent(ev) === buildingId), [events, buildingId]);
  const state = states[activeBuilding.id];
  const stateLabel = { waiting: "WAITING ON VOTES", confirmed: "CONFIRMED", quiet: "QUIET" }[state];
  const confirmedCount = buildingEvents.filter((e) => e.status === "verified").length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[200px] flex-1">
          <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.12em] text-paper2/70">
            <span>STOPS CLEARED {clearedCount}/{BUILDINGS.length}</span>
            <span>{LEVELS.length} LEVELS</span>
          </div>
          <div className="mt-1.5 flex gap-1" role="img" aria-label={`${clearedCount} of ${BUILDINGS.length} stops cleared`}>
            {BUILDINGS.map((b) => (
              <span
                key={b.id}
                aria-hidden="true"
                className="h-2.5 flex-1 border border-white/20"
                style={{ background: states[b.id] === "confirmed" ? "#67F5C6" : states[b.id] === "waiting" ? "#FFB454" : "#1A2A40" }}
              />
            ))}
          </div>
        </div>
        <PostForm onPosted={handlePosted} />
      </div>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <div className="tally-float depth-map">
          <div className="tally-map">
            <svg
              viewBox="0 0 884 650"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <pattern id="tally-grid" width="52" height="52" patternUnits="userSpaceOnUse">
                  <path d="M 52 0 L 0 0 0 52" fill="none" stroke="#5CEFFF" strokeOpacity="0.16" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="884" height="650" fill="transparent" />
              <rect width="884" height="650" fill="url(#tally-grid)" />
              <path d={roadPathPx()} fill="none" stroke="#5b2fb0" strokeWidth="18" strokeLinecap="round" opacity="0.6" />
              <path d={roadPathPx()} fill="none" stroke="#2ee6ff" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
              <path d={roadPathPx()} fill="none" stroke="#E8F6FF" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 10" />
            </svg>
            <p className="pointer-events-none absolute left-3 top-2.5 z-10 font-mono text-[8px] uppercase tracking-[0.14em] text-paper2/60 sm:left-5 sm:top-3.5 sm:text-[9px]">
              ONE ROAD · EVERY DEPARTMENT
            </p>
            <p className="pointer-events-none absolute right-3 top-2.5 z-10 hidden font-mono text-[9px] tracking-[0.04em] text-paper2/60 sm:block sm:right-5 sm:top-3.5">
              ● CONFIRMED&nbsp;&nbsp; ◐ WAITING&nbsp;&nbsp; ○ QUIET
            </p>
            {BUILDINGS.map((b, i) => (
              <LevelPin
                key={b.id}
                b={b}
                state={states[b.id]}
                active={buildingId === b.id}
                stars={Math.min(3, verifiedCounts[b.id] || 0)}
                index={i}
                onTap={() => setBuildingId(b.id)}
              />
            ))}
          </div>
        </div>

        <aside className="tally-card tally-float depth-panel p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-primary">
              STOP {String(BUILDINGS.findIndex((b) => b.id === activeBuilding.id) + 1).padStart(2, "0")} / {String(BUILDINGS.length).padStart(2, "0")}
            </p>
            <span className={`tally-tag ${state === "waiting" ? "tally-tag-oxide" : state === "confirmed" ? "tally-tag-sage" : ""}`}>
              {stateLabel}
            </span>
          </div>
          <h2 className="mt-3 font-display text-[28px] font-bold leading-[0.95] text-ink sm:text-[32px]">
            {activeBuilding.label}.
          </h2>
          <p className="mt-1.5 font-mono text-[10px] text-muted">
            {activeBuilding.code} · {buildingEvents.length} notice{buildingEvents.length === 1 ? "" : "s"} · {confirmedCount} confirmed
          </p>

          <hr className="tally-rule my-4" />

          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">FILTER BY LEVEL</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {LEVELS.map((lv) => (
                <button
                  key={lv}
                  onClick={() => setLevel(level === lv ? null : lv)}
                  aria-pressed={level === lv}
                  className={`min-h-[36px] border px-2.5 font-mono text-[10px] transition-colors ${
                    level === lv ? "border-primary bg-primary text-white" : "border-border bg-paper text-muted hover:text-ink"
                  }`}
                >
                  {lv}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {buildingEvents.length === 0 ? (
              <div>
                <p className="font-display text-[24px] font-bold leading-none text-ink">QUIET.</p>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">No notices yet for this hall.</p>
              </div>
            ) : (
              buildingEvents.map((ev) => (
                <RoadNotice key={ev.id} ev={ev} onChanged={handlePosted} />
              ))
            )}
          </div>

          <div className="mt-4 border-t border-border pt-3">
            <a href="/app/board" className="tally-link text-[12px]">
              Post a venue change →
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
