<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { BUILDINGS, PERIODS } from "$lib/campus";
  import { api, getHeat, getSchedule } from "$lib/api";
  import { prettyDay } from "$lib/format";

  let schedule: any = null;
  let heat: any = null;
  let loading = true;

  let venue = BUILDINGS[0].code;
  let period = PERIODS[0];
  let fromVenue = "";
  let fromPeriod = "";
  let note = "";
  let busy = false;
  let msg = "";
  let msgKind: "good" | "error" | "" = "";

  async function load() {
    const [s, h] = await Promise.all([
      getSchedule().catch(() => null),
      getHeat().catch(() => null),
    ]);
    schedule = s;
    heat = h;
    loading = false;
  }

  async function queueSwap() {
    busy = true;
    msg = "";
    msgKind = "";
    try {
      const res = await api<any>("/api/schedule", {
        method: "POST",
        body: JSON.stringify({
          venue,
          period,
          from_venue: fromVenue || null,
          from_period: fromPeriod || null,
          note: note.trim() || null,
        }),
      });
      msg = res.persisted === false ? "Hint queued in memory — storage migration pending." : "Swap hint queued for the next mined block.";
      msgKind = "good";
      note = "";
      await load();
    } catch (e: any) {
      msg = e?.message || "Could not queue swap.";
      msgKind = "error";
    } finally {
      busy = false;
    }
  }

  onMount(() => {
    void load();
  });

  $: order = schedule?.lattice_order || Math.max(1, Math.round(Math.sqrt(schedule?.cells?.length || 0)) || 6);
  $: pendingSwaps = schedule?.pending_swaps || [];
</script>

<div class="page page--wide">
  <div class="page-head">
    <div>
      <div class="eyebrow"><span class="pulse-dot"></span> canonical timetable lattice</div>
      <h1 class="page-title">The winning<br /><em>grid.</em></h1>
    </div>
    <div class="head-stats">
      <div class="head-stat"><small>version</small><b>{schedule?.version ?? "—"}</b></div>
      <div class="head-stat"><small>order</small><b class="accent">{schedule?.version ? order : "—"}</b></div>
      <div class="head-stat"><small>score</small><b>{schedule?.score ?? "—"}</b></div>
      <div class="head-stat"><small>winner</small><b class="violet-text">{schedule?.winner ? `@${schedule.winner}` : "—"}</b></div>
    </div>
  </div>

  {#if loading}
    <div class="panel" style="margin-top: 28px; padding: 40px; text-align: center;"><span class="mono faint">reading lattice…</span></div>
  {:else if !schedule?.cells?.length}
    <div class="panel edge empty-panel" style="margin-top: 28px;">
      <div class="empty-orb"><i></i></div>
      <h2 class="h2" style="margin-top: 14px;">No winning grid yet.</h2>
      <div class="eyebrow" style="margin-top: 8px;">the first mined block writes the timetable</div>
      <div class="empty-actions">
        <a class="btn" href="/app/mining"><Icon name="pick" size={14} /> Mine the first block</a>
        <a class="btn ghost" href="/app/board">Post a move</a>
      </div>
    </div>
  {:else}
    <div class="panel-head" style="margin-top: 30px; border: 1px solid var(--wire-soft); border-bottom: none; background: rgba(10,17,25,0.5);">
      <span>v{schedule.version} · {schedule.cells.length} slots</span>
      <span class="tag">{schedule.ticket ? `ticket ${String(schedule.ticket).slice(0, 16)}…` : "ticket"}</span>
    </div>
    <div class="schedule-grid" style={`grid-template-columns: repeat(${order}, minmax(92px, 1fr)); margin-top: 0;`}>
      {#each schedule.cells as cell}
        <div class="schedule-cell" class:hot={heat?.hottest && heat.hottest === cell.building_id}>
          <i></i>
          <small>{cell.period}</small>
          <b>{cell.hall}</b>
          <span>{cell.programme} · {cell.level}</span>
        </div>
      {/each}
    </div>
    <div class="road-legend" style="padding-left: 0;">
      <span><i class="c"></i> hottest hall ({heat?.hottest ? heat.hottest.toUpperCase() : "none"})</span>
      <span>rows = periods · columns = halls</span>
    </div>

    <div class="split-2" style="margin-top: 34px;">
      <section class="panel edge">
        <div class="panel-head">
          <span>swap hint</span>
          <span class="tag">not instant</span>
        </div>
        <div class="panel-body stack sm">
          <div class="field-row">
            <div style="flex: 1 1 140px;">
              <label class="field-label" for="venue">venue</label>
              <select id="venue" class="select" bind:value={venue}>
                {#each BUILDINGS as b}<option value={b.code}>{b.code}</option>{/each}
              </select>
            </div>
            <div style="flex: 1 1 110px;">
              <label class="field-label" for="period">period</label>
              <select id="period" class="select" bind:value={period}>
                {#each PERIODS as p}<option value={p}>{p}</option>{/each}
              </select>
            </div>
          </div>
          <div class="field-row">
            <div style="flex: 1 1 140px;">
              <label class="field-label" for="fromvenue">from venue (optional)</label>
              <select id="fromvenue" class="select" bind:value={fromVenue}>
                <option value="">any</option>
                {#each BUILDINGS as b}<option value={b.code}>{b.code}</option>{/each}
              </select>
            </div>
            <div style="flex: 1 1 110px;">
              <label class="field-label" for="fromperiod">from period</label>
              <select id="fromperiod" class="select" bind:value={fromPeriod}>
                <option value="">any</option>
                {#each PERIODS as p}<option value={p}>{p}</option>{/each}
              </select>
            </div>
          </div>
          <div>
            <label class="field-label" for="note">note</label>
            <input id="note" class="input" bind:value={note} placeholder="why this move" maxlength="180" />
          </div>
          <button class="btn" on:click={queueSwap} disabled={busy}>
            {#if busy}queueing…{:else}<Icon name="send" size={14} /> Queue hint{/if}
          </button>
          {#if msg}<div class="notice" class:good={msgKind === "good"} class:error={msgKind === "error"}>{msg}</div>{/if}
          <div class="tiny faint">Hints are consumed when a later winning grid lands. Nothing moves instantly.</div>
        </div>
      </section>

      <section class="panel edge--violet">
        <div class="panel-head">
          <span>pending hints</span>
          <span class="tag violet">{pendingSwaps.length}</span>
        </div>
        <div class="panel-body">
          {#if pendingSwaps.length === 0}
            <div class="leader-empty"><span>No swap hints queued.</span></div>
          {:else}
            <div class="swap-list" style="margin-top: 0; border-top: none;">
              {#each pendingSwaps as s}
                <div class="swap-row">
                  <div class="swap-orb"><i></i></div>
                  <div class="swap-body">
                    <b>{s.venue} · {s.period}</b>
                    <small>{s.from_venue ? `${s.from_venue} ${s.from_period || ""} → ` : ""}{s.note || "queued hint"} · {prettyDay(s.created_at)}</small>
                  </div>
                  <span class="chip violet">{s.status}</span>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      </section>
    </div>
  {/if}
</div>
