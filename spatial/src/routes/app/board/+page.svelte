<script lang="ts">
  import { onMount } from "svelte";
  import { BUILDINGS, PERIODS } from "$lib/campus";
  import Icon from "$lib/components/Icon.svelte";
  import { getEvents, postTimetable, type EventRow } from "$lib/api";
  import { profile, token } from "$lib/session";
  import { clock, explainCode, lagosToday, prettyDay } from "$lib/format";

  let pending: EventRow[] = [];
  let verified: EventRow[] = [];
  let loading = true;
  let busy = false;
  let msg = "";
  let msgKind: "good" | "error" | "" = "";

  let title = "";
  let venue = BUILDINGS[0].code;
  let event_date = lagosToday();
  let event_time = PERIODS[0];
  let scope_type = "general";
  let scope_value = "";
  let severity = "move";

  async function load() {
    const [p, v] = await Promise.all([
      getEvents({ status: "pending", limit: 40 }).catch(() => [] as EventRow[]),
      getEvents({ status: "verified", limit: 40 }).catch(() => [] as EventRow[]),
    ]);
    pending = p;
    verified = v;
    loading = false;
  }

  async function submit() {
    msg = "";
    msgKind = "";
    if (!$token || !$profile) {
      msg = "Unlock your wallet on Profile first.";
      msgKind = "error";
      return;
    }
    if (!title.trim()) {
      msg = "Name the change first.";
      msgKind = "error";
      return;
    }
    busy = true;
    try {
      const res = await postTimetable(
        {
          title: title.trim(),
          venue,
          event_date,
          event_time,
          scope_type,
          scope_value: scope_value.trim() || null,
          severity,
          created_by: $profile.id,
        },
        $token
      );
      if (res.duplicate) {
        msg = "Already on the board.";
        msgKind = "good";
      } else {
        const mined = res.mining?.round !== undefined ? ` · mined into round ${res.mining.round}` : res.mining?.skipped ? ` · mining skipped (${res.mining.skipped})` : "";
        msg = `Posted.${mined}`;
        msgKind = "good";
        title = "";
        scope_value = "";
      }
      await load();
    } catch (e: any) {
      msg = explainCode(e?.code || "", e?.status || 0, e?.message || "Could not post.");
      msgKind = "error";
    } finally {
      busy = false;
    }
  }

  onMount(() => {
    void load();
  });
</script>

<div class="page page--wide">
  <div class="page-head">
    <div>
      <div class="eyebrow"><span class="pulse-dot pulse-dot--violet"></span> student noticeboard</div>
      <h1 class="page-title">The board.<br /><em>Post a move.</em></h1>
    </div>
    <div class="head-stats">
      <div class="head-stat"><small>pending</small><b class="violet-text">{pending.length}</b></div>
      <div class="head-stat"><small>sealed</small><b class="accent">{verified.length}</b></div>
      <div class="head-stat"><small>quorum</small><b>8</b></div>
    </div>
  </div>

  <div class="board-grid">
    <section class="panel edge panel board-col">
      <div class="panel-head">
        <span>pending</span>
        <span class="tag violet">{pending.length}</span>
      </div>
      <div class="panel-body">
        <div class="stack sm">
          {#if loading}
            <div class="notice">Scanning board…</div>
          {:else if pending.length === 0}
            <div class="leader-empty"><span>Nothing waiting.</span></div>
          {:else}
            {#each pending.slice(0, 8) as ev (ev.id)}
              <div class="slip-card">
                <div class="slip-top">
                  <span>{prettyDay(ev.event_date)} · {clock(ev.event_time) || ev.event_time}</span>
                  <span>{ev.severity || "move"}</span>
                </div>
                <div class="slip-venue">{ev.venue}</div>
                <div class="slip-title">{ev.title}</div>
              </div>
            {/each}
          {/if}
        </div>
        <div class="board-col-foot">
          <span>{pending.length > 8 ? `+${pending.length - 8} more` : "waiting for weight"}</span>
          <a href="/app/roadmap">vote on road →</a>
        </div>
      </div>
    </section>

    <section class="panel edge--violet panel board-col">
      <div class="panel-head">
        <span>sealed</span>
        <span class="tag">{verified.length}</span>
      </div>
      <div class="panel-body">
        <div class="stack sm">
          {#if loading}
            <div class="notice">Scanning board…</div>
          {:else if verified.length === 0}
            <div class="leader-empty"><span>No quorum yet.</span></div>
          {:else}
            {#each verified.slice(0, 8) as ev (ev.id)}
              <div class="slip-card">
                <div class="slip-top">
                  <span>{prettyDay(ev.event_date)} · {clock(ev.event_time) || ev.event_time}</span>
                  <span class="accent">sealed</span>
                </div>
                <div class="slip-venue">{ev.venue}</div>
                <div class="slip-title">{ev.title}</div>
              </div>
            {/each}
          {/if}
        </div>
        <div class="board-col-foot">
          <span>{verified.length > 8 ? `+${verified.length - 8} more` : "queued for a block"}</span>
          <a href="/app/rounds">see blocks →</a>
        </div>
      </div>
    </section>

    <section class="panel edge panel board-col">
      <div class="panel-head">
        <span>new signal</span>
        <span class="tag">post</span>
      </div>
      <div class="panel-body">
        <div class="stack sm">
          <div>
            <label class="field-label" for="title">change</label>
            <input id="title" class="input" bind:value={title} placeholder="e.g. Anatomy lecture moved" maxlength="160" />
          </div>
          <div>
            <label class="field-label" for="venue">hall</label>
            <select id="venue" class="select" bind:value={venue}>
              {#each BUILDINGS as b}
                <option value={b.code}>{b.code} — {b.label}</option>
              {/each}
            </select>
          </div>
          <div class="field-row">
            <div style="flex: 1 1 140px;">
              <label class="field-label" for="date">date</label>
              <input id="date" class="input" type="date" bind:value={event_date} />
            </div>
            <div style="flex: 1 1 110px;">
              <label class="field-label" for="time">time</label>
              <select id="time" class="select" bind:value={event_time}>
                {#each PERIODS as p}
                  <option value={p}>{p}</option>
                {/each}
              </select>
            </div>
          </div>
          <div class="field-row">
            <div style="flex: 1 1 130px;">
              <label class="field-label" for="scope">scope</label>
              <select id="scope" class="select" bind:value={scope_type}>
                <option value="general">general</option>
                <option value="department">department</option>
                <option value="level">level</option>
                <option value="programme">programme</option>
              </select>
            </div>
            <div style="flex: 1 1 130px;">
              <label class="field-label" for="severity">kind</label>
              <select id="severity" class="select" bind:value={severity}>
                <option value="move">move</option>
                <option value="shift">shift</option>
                <option value="cancelled">cancelled</option>
              </select>
            </div>
          </div>
          <div>
            <label class="field-label" for="scopeval">for whom (optional)</label>
            <input id="scopeval" class="input" bind:value={scope_value} placeholder="200L · MBBS" maxlength="100" />
          </div>
          <button class="btn wide" on:click={submit} disabled={busy}>
            {#if busy}posting…{:else}<Icon name="send" size={14} /> post change{/if}
          </button>
          {#if msg}
            <div class="notice" class:good={msgKind === "good"} class:error={msgKind === "error"}>{msg}</div>
          {/if}
          {#if !$token}
            <div class="tiny faint">wallet locked · <a href="/app/profile" style="color: var(--cyan);">unlock on profile</a></div>
          {/if}
        </div>
      </div>
    </section>
  </div>
</div>
