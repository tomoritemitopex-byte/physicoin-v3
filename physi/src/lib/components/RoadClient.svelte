<script lang="ts">
  import { onMount } from "svelte";
  import { invalidateAll } from "$app/navigation";
  import { BUILDINGS, LEVELS, NODE_POSITIONS } from "$lib/campus";
  import QuizPost from "$lib/components/QuizPost.svelte";

  type FeedEvent = {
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

  type BuildingState = "waiting" | "confirmed" | "quiet";

  export let events: FeedEvent[] = [];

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

  function buildingStates(list: FeedEvent[]): Record<string, BuildingState> {
    const states: Record<string, BuildingState> = {};
    for (const b of BUILDINGS) states[b.id] = "quiet";
    for (const ev of list) {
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

  $: states = buildingStates(events);
  $: verifiedCounts = (() => {
    const counts: Record<string, number> = {};
    for (const b of BUILDINGS) counts[b.id] = 0;
    for (const ev of events) {
      if (ev.status !== "verified") continue;
      const building = buildingForEvent(ev);
      if (building) counts[building] += 1;
    }
    return counts;
  })();
  $: clearedCount = BUILDINGS.filter((b) => states[b.id] === "confirmed").length;

  const initialStates = buildingStates(events);
  let buildingId = BUILDINGS.find((b) => initialStates[b.id] === "waiting")?.id || BUILDINGS[0].id;
  let level: string | null = null;

  onMount(() => {
    try {
      const raw = localStorage.getItem("physi_profile");
      const lv = raw ? JSON.parse(raw)?.level : null;
      if (lv) level = lv;
    } catch {}
  });

  $: activeBuilding = BUILDINGS.find((b) => b.id === buildingId) || BUILDINGS[0];
  $: buildingEvents = events.filter((ev) => buildingForEvent(ev) === buildingId);
  $: state = states[activeBuilding.id];
  $: stateLabel = ({ waiting: "WAITING ON VOTES", confirmed: "CONFIRMED", quiet: "QUIET" } as const)[state];
  $: confirmedCount = buildingEvents.filter((e) => e.status === "verified").length;

  function handlePosted() {
    invalidateAll();
  }

  // Per-notice voting state, keyed by event id.
  let tallies: Record<string, { yes: number; no: number; required: number; status: string }> = {};
  let busyId: string | null = null;
  let busyVote: "YES" | "NO" | null = null;
  let noticesMsg: Record<string, string> = {};

  async function loadTally(ev: FeedEvent) {
    if (ev.status !== "pending") return;
    try {
      const r = await fetch(`/api/verify?event_id=${encodeURIComponent(ev.id)}`, { cache: "no-store" });
      const j = await r.json();
      if (j?.ok) {
        tallies = {
          ...tallies,
          [ev.id]: {
            yes: Number(j.yes) || 0,
            no: Number(j.no) || 0,
            required: Number(j.required) || 1,
            status: String(j.status || "pending"),
          },
        };
      }
    } catch {}
  }

  // Fetch tallies whenever the visible pending notices change.
  let loadedKey = "";
  $: pendingKey = buildingEvents
    .filter((e) => e.status === "pending")
    .map((e) => e.id)
    .join(",");
  $: if (pendingKey && pendingKey !== loadedKey && typeof window !== "undefined") {
    loadedKey = pendingKey;
    for (const ev of buildingEvents) {
      if (ev.status === "pending") loadTally(ev);
    }
  }

  async function vote(ev: FeedEvent, v: "YES" | "NO") {
    const uid = myId();
    if (!uid) {
      noticesMsg = { ...noticesMsg, [ev.id]: "Create a handle on Profile first." };
      return;
    }
    const t = token();
    if (!t) {
      noticesMsg = { ...noticesMsg, [ev.id]: "Unlock your wallet on Profile, then come back." };
      return;
    }
    busyId = ev.id;
    busyVote = v;
    noticesMsg = { ...noticesMsg, [ev.id]: "" };
    try {
      const r = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${t}` },
        body: JSON.stringify({ verifier_id: uid, event_id: ev.id, vote: v }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok !== false) {
        const text = j.promoted
          ? "CONFIRMED — quorum reached. A mine can now seal it."
          : v === "YES"
            ? "Counted — real weight recorded."
            : "Counted.";
        noticesMsg = { ...noticesMsg, [ev.id]: text };
        await loadTally(ev);
        invalidateAll();
        handlePosted();
      } else if (j.code === "SELF_VOUCH") {
        noticesMsg = { ...noticesMsg, [ev.id]: "You can't vouch for your own notice." };
      } else if (j.code === "NO_TOKEN" || j.code === "BAD_TOKEN" || j.code === "REVOKED") {
        noticesMsg = { ...noticesMsg, [ev.id]: "Unlock your wallet on Profile, then retry." };
      } else if (j.code === "UNKNOWN_EVENT") {
        noticesMsg = { ...noticesMsg, [ev.id]: "This event is no longer listed." };
      } else {
        noticesMsg = { ...noticesMsg, [ev.id]: String(j.message || "Vote failed.") };
      }
    } catch {
      noticesMsg = { ...noticesMsg, [ev.id]: "Network error — try again." };
    } finally {
      busyId = null;
      busyVote = null;
    }
  }
</script>

<div>
  <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
    <div class="min-w-[200px] flex-1">
      <div class="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.12em] text-paper2/70">
        <span>STOPS CLEARED {clearedCount}/{BUILDINGS.length}</span>
        <span>{LEVELS.length} LEVELS</span>
      </div>
      <div class="mt-1.5 flex gap-1" role="img" aria-label={`${clearedCount} of ${BUILDINGS.length} stops cleared`}>
        {#each BUILDINGS as b (b.id)}
          <span
            aria-hidden="true"
            class="h-2.5 flex-1 border border-white/20"
            style={`background: ${states[b.id] === "confirmed" ? "#67F5C6" : states[b.id] === "waiting" ? "#FFB454" : "#1A2A40"}`}
          ></span>
        {/each}
      </div>
    </div>
    <QuizPost onPosted={handlePosted} />
  </div>

  <div class="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
    <div class="tally-float depth-map">
      <div class="tally-map">
        <svg viewBox="0 0 884 650" preserveAspectRatio="none" class="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <pattern id="tally-grid" width="52" height="52" patternUnits="userSpaceOnUse">
              <path d="M 52 0 L 0 0 0 52" fill="none" stroke="#5CEFFF" stroke-opacity="0.16" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="884" height="650" fill="transparent" />
          <rect width="884" height="650" fill="url(#tally-grid)" />
          <path d={roadPathPx()} fill="none" stroke="#5b2fb0" stroke-width="18" stroke-linecap="round" opacity="0.6" />
          <path d={roadPathPx()} fill="none" stroke="#2ee6ff" stroke-width="4" stroke-linecap="round" opacity="0.9" />
          <path d={roadPathPx()} fill="none" stroke="#E8F6FF" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2 10" />
        </svg>
        <p class="pointer-events-none absolute left-3 top-2.5 z-10 font-mono text-[8px] uppercase tracking-[0.14em] text-paper2/60 sm:left-5 sm:top-3.5 sm:text-[9px]">
          ONE ROAD · EVERY DEPARTMENT
        </p>
        <p class="pointer-events-none absolute right-3 top-2.5 z-10 hidden font-mono text-[9px] tracking-[0.04em] text-paper2/60 sm:block sm:right-5 sm:top-3.5">
          ● CONFIRMED&nbsp;&nbsp; ◐ WAITING&nbsp;&nbsp; ○ QUIET
        </p>
        {#each BUILDINGS as b, i (b.id)}
          {@const pos = NODE_POSITIONS[b.id]}
          {@const st = states[b.id]}
          {@const live = st === "waiting"}
          {@const cleared = st === "confirmed"}
          {@const stars = Math.min(3, verifiedCounts[b.id] || 0)}
          <button
            onclick={() => (buildingId = b.id)}
            aria-pressed={buildingId === b.id}
            aria-label={`Stop ${i + 1}: ${b.label} — ${
              cleared
                ? `cleared${stars ? `, ${stars} star${stars > 1 ? "s" : ""}` : ""}`
                : live
                  ? "live now, waiting on votes"
                  : "no notices yet"
            }`}
            class="tally-pin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            style={`left: ${pos.x}%; top: ${(pos.y / 1000) * 100}%; --z: ${live ? "64px" : cleared ? "32px" : `${i * 3}px`}`}
          >
            {#if live && buildingId === b.id}
              <span aria-hidden="true" class="tally-pin-ring"></span>
            {/if}
            <span
              class="tally-pin-dot"
              style={`background: ${cleared ? "#67F5C6" : live ? "#FFB454" : "#0B1424"}; color: ${live ? "#031018" : cleared ? "#031018" : "#E8F6FF"}`}
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <span class={`tally-pin-label ${live ? "!text-primary" : ""}`}>
              {b.code}{cleared && stars > 0 ? ` ${"★".repeat(stars)}` : live ? " · LIVE" : ""}
            </span>
          </button>
        {/each}
      </div>
    </div>

    <aside class="tally-card tally-float depth-panel p-4 sm:p-5">
      <div class="flex items-center justify-between gap-2">
        <p class="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-primary">
          STOP {String(BUILDINGS.findIndex((b) => b.id === activeBuilding.id) + 1).padStart(2, "0")} / {String(
            BUILDINGS.length
          ).padStart(2, "0")}
        </p>
        <span class={`tally-tag ${state === "waiting" ? "tally-tag-oxide" : state === "confirmed" ? "tally-tag-sage" : ""}`}>
          {stateLabel}
        </span>
      </div>
      <h2 class="mt-3 font-display text-[28px] font-bold leading-[0.95] text-ink sm:text-[32px]">{activeBuilding.label}.</h2>
      <p class="mt-1.5 font-mono text-[10px] text-muted">
        {activeBuilding.code} · {buildingEvents.length} notice{buildingEvents.length === 1 ? "" : "s"} · {confirmedCount} confirmed
      </p>

      <hr class="tally-rule my-4" />

      <div>
        <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">FILTER BY LEVEL</p>
        <div class="mt-2 flex flex-wrap gap-1.5">
          {#each LEVELS as lv (lv)}
            <button
              onclick={() => (level = level === lv ? null : lv)}
              aria-pressed={level === lv}
              class={`min-h-[36px] border px-2.5 font-mono text-[10px] transition-colors ${
                level === lv ? "border-primary bg-primary text-white" : "border-border bg-paper text-muted hover:text-ink"
              }`}
            >
              {lv}
            </button>
          {/each}
        </div>
      </div>

      <div class="mt-4 space-y-3">
        {#if buildingEvents.length === 0}
          <div>
            <p class="font-display text-[24px] font-bold leading-none text-ink">QUIET.</p>
            <p class="mt-2 text-[13px] leading-relaxed text-muted">No notices yet for this hall.</p>
          </div>
        {:else}
          {#each buildingEvents as ev (ev.id)}
            {@const pending = ev.status === "pending"}
            {@const t = tallies[ev.id]}
            {#if !pending}
              <div class="tally-card-flat p-3.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-sage-ink">✓ CONFIRMED</span>
                  <span class="font-mono text-[9px] text-muted">
                    {ev.block_round != null ? `SEALED · BLOCK #${ev.block_round}` : "AWAITING BLOCK"}
                  </span>
                </div>
                <p class="mt-1.5 font-display text-[18px] font-semibold leading-[1.12] text-ink">{ev.title}</p>
                <p class="mt-1 font-mono text-[9px] leading-relaxed text-muted">
                  {ev.venue}{clock(ev.event_time) ? ` · ${clock(ev.event_time)}` : ""}{ev.scope_value ? ` · ${ev.scope_value}` : ""}
                </p>
              </div>
            {:else}
              {@const required = Math.max(1, t?.required ?? 1)}
              {@const yes = t?.yes ?? 0}
              {@const pct = Math.min(100, Math.round((yes / required) * 100))}
              <div class="tally-card-flat p-3.5">
                <div class="flex items-start justify-between gap-2">
                  <p class="font-display text-[18px] font-semibold leading-[1.12] text-ink">{ev.title}</p>
                  <span class="tally-tag tally-tag-oxide shrink-0">PENDING</span>
                </div>
                <p class="mt-1 font-mono text-[9px] leading-relaxed text-muted">
                  {ev.venue}{clock(ev.event_time) ? ` · ${clock(ev.event_time)}` : ""}{ev.scope_value ? ` · ${ev.scope_value}` : ""}
                </p>
                {#if t}
                  <div class="mt-3">
                    <div class="flex items-center justify-between font-mono text-[9px] text-muted">
                      <span>YES WEIGHT {yes}</span>
                      <span class="font-semibold text-primary">{yes} / {required} QUORUM</span>
                    </div>
                    <div class="mt-1.5 h-2.5 border border-ink bg-paper2 p-[1px]">
                      <div class="h-full bg-accent" style={`width: ${pct}%`}></div>
                    </div>
                    <p class="mt-1 font-mono text-[9px] text-muted">{Math.max(0, required - yes)} more weight confirms it.</p>
                  </div>
                {/if}
                <div class="mt-3 flex flex-wrap gap-2">
                  <button
                    onclick={() => vote(ev, "YES")}
                    disabled={busyId !== null}
                    class="tally-btn min-h-[40px] flex-1 px-3"
                  >
                    {busyId === ev.id && busyVote === "YES" ? "COUNTING…" : "VOTE YES"}
                  </button>
                  <button
                    onclick={() => vote(ev, "NO")}
                    disabled={busyId !== null}
                    class="tally-btn tally-btn-secondary min-h-[40px] px-4"
                  >
                    {busyId === ev.id && busyVote === "NO" ? "…" : "NO"}
                  </button>
                </div>
                {#if noticesMsg[ev.id]}
                  <p role="status" aria-live="polite" class="mt-2 border border-ink bg-paper px-2 py-1.5 font-mono text-[9px] leading-relaxed text-ink">
                    {noticesMsg[ev.id]}
                  </p>
                {/if}
              </div>
            {/if}
          {/each}
        {/if}
      </div>

      <div class="mt-4 border-t border-border pt-3">
        <p class="tally-link text-[12px]">Use “+ Post” above to add a venue change →</p>
      </div>
    </aside>
  </div>
</div>
