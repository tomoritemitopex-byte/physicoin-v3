<script lang="ts">
  import { onMount } from "svelte";
  import { BUILDINGS, NODE_POSITIONS, roadPath } from "$lib/campus";
  import Icon from "$lib/components/Icon.svelte";
  import { castVote, getEvents, getTally, type EventRow, type Tally } from "$lib/api";
  import { profile, token } from "$lib/session";
  import { clock, explainCode, prettyDay } from "$lib/format";

  let events: EventRow[] = [];
  let loading = true;
  let selected: string | null = null;
  let filter: "all" | "pending" | "verified" = "all";
  let tallies: Record<string, Tally> = {};
  let votingId = "";
  let msgFor = "";
  let msg = "";

  const path = roadPath();
  const X_SCALE = 3.6;
  const allBuildings = BUILDINGS;

  function hayOf(ev: EventRow): string {
    return `${ev.venue || ""} ${ev.title || ""}`.toLowerCase();
  }

  function matches(ev: EventRow, buildingId: string): boolean {
    const b = allBuildings.find((x) => x.id === buildingId);
    if (!b) return false;
    const hay = hayOf(ev);
    return hay.includes(b.code.toLowerCase()) || hay.includes(b.id.toLowerCase()) || hay.includes(b.label.toLowerCase());
  }

  function statusFor(buildingId: string): "waiting" | "confirmed" | "" {
    const list = events.filter((ev) => matches(ev, buildingId));
    if (list.some((ev) => ev.status === "pending")) return "waiting";
    if (list.some((ev) => ev.status === "verified")) return "confirmed";
    return "";
  }

  function countFor(buildingId: string): number {
    return events.filter((ev) => matches(ev, buildingId)).length;
  }

  $: visible = events.filter((ev) => {
    if (filter !== "all" && ev.status !== filter) return false;
    if (selected && !matches(ev, selected)) return false;
    return true;
  });
  $: selectedBuilding = selected ? allBuildings.find((b) => b.id === selected) : null;

  async function load() {
    try {
      const [pending, verified] = await Promise.all([
        getEvents({ status: "pending", limit: 100 }),
        getEvents({ status: "verified", limit: 100 }),
      ]);
      events = [...pending, ...verified];
      const rows = await Promise.all(
        pending.map(async (ev) => {
          try {
            return [ev.id, await getTally(ev.id)] as const;
          } catch {
            return null;
          }
        })
      );
      const next: Record<string, Tally> = {};
      for (const row of rows) if (row) next[row[0]] = row[1];
      tallies = next;
    } finally {
      loading = false;
    }
  }

  function toggle(id: string) {
    selected = selected === id ? null : id;
  }

  async function vote(ev: EventRow, kind: "YES" | "NO") {
    if (!$token || !$profile) {
      msgFor = ev.id;
      msg = "Unlock your wallet on Profile first.";
      return;
    }
    votingId = ev.id;
    msgFor = "";
    msg = "";
    try {
      const res = await castVote({ event_id: ev.id, verifier_id: $profile.id, vote: kind }, $token);
      tallies = { ...tallies, [ev.id]: { ...(tallies[ev.id] || { required: 8 }), ...res, required: res.required ?? tallies[ev.id]?.required ?? 8 } };
      msgFor = ev.id;
      msg = res.promoted ? "Quorum reached — sealed for the next block." : `${kind} counted.`;
      if (res.promoted) {
        events = events.map((x) => (x.id === ev.id ? { ...x, status: "verified" } : x));
      }
    } catch (e: any) {
      msgFor = ev.id;
      msg = explainCode(e?.code || "", e?.status || 0, e?.message || "Vote failed.");
    } finally {
      votingId = "";
    }
  }

  onMount(() => {
    void load();
  });
</script>

<div class="page page--wide">
  <div class="page-head">
    <div>
      <div class="eyebrow"><span class="pulse-dot"></span> eight halls · one line</div>
      <h1 class="page-title">The road<br /><em>through campus.</em></h1>
    </div>
    <div class="head-stats">
      <div class="head-stat"><small>halls</small><b>{allBuildings.length}</b></div>
      <div class="head-stat"><small>pending</small><b class="violet-text">{events.filter((e) => e.status === "pending").length}</b></div>
      <div class="head-stat"><small>sealed</small><b class="accent">{events.filter((e) => e.status === "verified").length}</b></div>
    </div>
  </div>

  <div class="road-layout">
    <aside class="road-map">
      <svg viewBox="0 0 360 1000" role="img" aria-label="Campus hall road map">
        <defs>
          <radialGradient id="nodeGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#00f0ff" stop-opacity="0.35" />
            <stop offset="100%" stop-color="#00f0ff" stop-opacity="0" />
          </radialGradient>
        </defs>
        <g transform={`scale(${X_SCALE} 1)`}>
          <path class="road-path" d={path} />
        </g>
        {#each allBuildings as b}
          {@const pos = NODE_POSITIONS[b.id]}
          {@const status = statusFor(b.id)}
          <g
            class="road-node {status}"
            class:on={selected === b.id}
            role="button"
            tabindex="0"
            aria-label={`${b.label}, ${countFor(b.id)} signals`}
            on:click={() => toggle(b.id)}
            on:keydown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggle(b.id);
              }
            }}
          >
            <circle cx={pos.x * X_SCALE} cy={pos.y} r="34" fill="url(#nodeGlow)" opacity={selected === b.id ? 0.9 : 0.35} />
            <circle class="node-ring" cx={pos.x * X_SCALE} cy={pos.y} r="20" />
            <circle class="node-core" cx={pos.x * X_SCALE} cy={pos.y} r="4" />
            <text x={pos.x * X_SCALE} y={pos.y + 38} text-anchor="middle">{b.code}</text>
            <text x={pos.x * X_SCALE} y={pos.y + 52} text-anchor="middle" style="font-size: 8px; fill: rgba(230,237,243,0.25);">{String(countFor(b.id)).padStart(2, "0")}</text>
          </g>
        {/each}
      </svg>
      <div class="road-legend">
        <span><i class="c"></i> sealed</span>
        <span><i class="v"></i> waiting</span>
        <span><i></i> quiet</span>
      </div>
    </aside>

    <div class="road-feed">
      <div class="road-filter">
        {#each ["all", "pending", "verified"] as f}
          <button class="pill" class:on={filter === f} on:click={() => (filter = f as any)}>{f}</button>
        {/each}
        {#if selectedBuilding}
          <button class="pill on" on:click={() => (selected = null)}>{selectedBuilding.code} ×</button>
        {/if}
        <span style="flex: 1;"></span>
        <a class="btn small ghost" href="/app/board"><Icon name="plus" size={13} /> Post change</a>
      </div>

      {#if loading}
        <div class="panel" style="padding: 30px; text-align: center;"><span class="mono faint">scanning halls…</span></div>
      {:else if visible.length === 0}
        <div class="panel empty-panel" style="margin-top: 4px;">
          <div class="empty-orb"><i></i></div>
          <h2 class="h3" style="margin-top: 12px;">This stretch is quiet.</h2>
          <div class="eyebrow" style="margin-top: 6px;">no signal in the current filter</div>
        </div>
      {:else}
        {#each visible as ev (ev.id)}
          {@const t = tallies[ev.id]}
          <div class="road-event">
            <div class="road-event-top">
              <span>{prettyDay(ev.event_date)} · {clock(ev.event_time) || ev.event_time}</span>
              <span class:accent={ev.status === "verified"} class:violet-text={ev.status !== "verified"}>{ev.status === "verified" ? "sealed" : "pending"}</span>
            </div>
            <div class="road-event-venue">{ev.venue}</div>
            <div class="road-event-title">{ev.title}</div>
            <div class="road-event-top" style="margin-top: 10px;">
              <span>{ev.scope_type}{ev.scope_value ? ` · ${ev.scope_value}` : ""} · {ev.severity || "move"}</span>
              {#if ev.status === "pending"}
                <span>{t ? `${t.yes}/${t.required} yes · ${t.no} no` : `${ev.required_points || 8} needed`}</span>
              {/if}
            </div>
            {#if ev.status === "pending"}
              <div class="road-vote">
                <button class="btn small" on:click={() => vote(ev, "YES")} disabled={votingId === ev.id}>YES</button>
                <button class="btn small ghost" on:click={() => vote(ev, "NO")} disabled={votingId === ev.id}>NO</button>
              </div>
            {/if}
            {#if msgFor === ev.id && msg}
              <div class="vote-msg" style="text-align: left; margin-top: 9px;">{msg}</div>
            {/if}
          </div>
        {/each}
      {/if}
    </div>
  </div>
</div>
