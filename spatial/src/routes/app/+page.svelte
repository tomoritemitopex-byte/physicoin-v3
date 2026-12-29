<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { castVote, getCurrentRound, getEvents, getLeaders, getStats, getTally, type EventRow, type Tally } from "$lib/api";
  import { profile, token } from "$lib/session";
  import { clock, explainCode, prettyDay, timeLeft } from "$lib/format";

  let stats = { users: 0, events: 0, verifications: 0, mined: 0, events_by_status: {} as Record<string, number> };
  let pending: EventRow[] = [];
  let verified: EventRow[] = [];
  let activeIdx = 0;
  let tally: Tally | null = null;
  let tallyFor = "";
  let voteMsg = "";
  let voting = false;
  let loading = true;
  let round: any = null;
  let left = 0;
  let leaders: any[] = [];
  let timer: ReturnType<typeof setInterval> | undefined;
  let refreshing = false;

  $: active = pending[activeIdx] ?? null;
  $: progress = tally ? Math.min(100, Math.round((Number(tally.yes || 0) / Math.max(1, Number(tally.required || 8))) * 100)) : 0;
  $: dash = 389.6;
  $: dashOffset = dash * (1 - progress / 100);

  $: if (active && active.id !== tallyFor) {
    tallyFor = active.id;
    tally = null;
    void fetchTally(active.id);
  }

  async function fetchTally(id: string) {
    try {
      const t = await getTally(id);
      if (tallyFor === id) tally = t;
    } catch {
      if (tallyFor === id) tally = null;
    }
  }

  async function loadRound() {
    try {
      round = await getCurrentRound();
      left = Number(round.ends_in_secs || 0);
    } catch {
      round = null;
    }
  }

  async function loadEvents() {
    const [p, v] = await Promise.all([
      getEvents({ status: "pending", limit: 60 }).catch(() => [] as EventRow[]),
      getEvents({ status: "verified", limit: 12 }).catch(() => [] as EventRow[]),
    ]);
    pending = p;
    verified = v;
    if (activeIdx >= pending.length) activeIdx = 0;
    loading = false;
  }

  async function loadAll() {
    await Promise.all([
      getStats().then((s) => (stats = { ...stats, ...s })).catch(() => {}),
      loadEvents(),
      loadRound(),
      getLeaders(5).then((l) => (leaders = l)).catch(() => {}),
    ]);
  }

  function select(i: number) {
    activeIdx = i;
    voteMsg = "";
  }

  async function vote(kind: "YES" | "NO") {
    if (!active) return;
    if (!$token || !$profile) {
      voteMsg = "Unlock your wallet on Profile first.";
      return;
    }
    voting = true;
    voteMsg = "";
    try {
      const res = await castVote({ event_id: active.id, verifier_id: $profile.id, vote: kind }, $token);
      tally = { ...(tally || { yes: 0, no: 0, required: 8 }), ...res, required: res.required ?? tally?.required ?? 8 };
      voteMsg = res.promoted ? "Quorum reached — sealed for the next block." : `${kind} counted.`;
      if (res.promoted) {
        await Promise.all([loadEvents(), getStats().then((s) => (stats = { ...stats, ...s })).catch(() => {})]);
      }
    } catch (e: any) {
      voteMsg = explainCode(e?.code || "", e?.status || 0, e?.message || "Vote failed.");
    } finally {
      voting = false;
    }
  }

  async function tick() {
    if (left > 0) left -= 1;
    if (left <= 0 && !refreshing) {
      refreshing = true;
      await Promise.all([loadRound(), loadEvents()]);
      refreshing = false;
    }
  }

  onMount(() => {
    void loadAll();
    timer = setInterval(() => void tick(), 1000);
    return () => {
      if (timer) clearInterval(timer);
    };
  });

  const markers = () => pending.slice(0, 8);
</script>

<div class="page page--wide">
  <div class="page-head">
    <div>
      <div class="eyebrow"><span class="pulse-dot"></span> live campus feed</div>
      <h1 class="page-title">Signal<br /><em>radar.</em></h1>
    </div>
    <div class="head-stats">
      <div class="head-stat"><small>wallets</small><b>{stats.users}</b></div>
      <div class="head-stat"><small>pending</small><b class="violet-text">{pending.length || stats.events_by_status?.pending || 0}</b></div>
      <div class="head-stat"><small>sealed</small><b class="accent">{verified.length || stats.events_by_status?.verified || 0}</b></div>
      <div class="head-stat"><small>next block</small><b>{round ? timeLeft(left) : "—"}</b></div>
    </div>
  </div>

  {#if loading}
    <div class="panel edge" style="margin-top: 28px; padding: 40px 24px; text-align: center;">
      <div class="empty-orbit"><div class="empty-orb"><i></i></div><span class="mono faint">scanning…</span></div>
    </div>
  {:else if active}
    <section class="radar">
      <div class="radar-top">
        <div class="eyebrow">pending · {activeIdx + 1}/{pending.length}</div>
        <div class="radar-markers">
          {#each markers() as _, i}
            <button class="radar-marker" class:on={i === activeIdx} on:click={() => select(i)} aria-label={`Pending ${i + 1}`}></button>
          {/each}
        </div>
      </div>

      <div class="panel edge radar-panel">
        <div class="radar-main">
          <div class="radar-venue">{active.venue}</div>
          <div class="radar-title">{active.title}</div>
          <div class="radar-meta">
            <span><Icon name="calendar" size={11} /> {prettyDay(active.event_date)}</span>
            <span>{clock(active.event_time)}</span>
            <span>{active.scope_type}{active.scope_value ? ` · ${active.scope_value}` : ""}</span>
            <span>{active.severity || "move"}</span>
          </div>

          <div class="vote-actions" style="border-top: none; padding: 22px 0 0; margin-top: 22px;">
            <button class="btn" on:click={() => vote("YES")} disabled={voting}>YES</button>
            <button class="btn ghost" on:click={() => vote("NO")} disabled={voting}>NO</button>
          </div>
          {#if voteMsg}
            <div class="vote-msg" style="text-align: left;">{voteMsg}</div>
          {/if}
        </div>

        <div class="radar-side">
          <div class="dial">
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <circle class="ring-track" cx="80" cy="80" r="62" />
              <circle class="ring-progress" cx="80" cy="80" r="62" stroke="#00f0ff" stroke-dasharray={dash} stroke-dashoffset={dashOffset} stroke-linecap="round" />
            </svg>
            <div class="dial-center">
              <div class="dial-value">{tally?.yes ?? 0}<small>/{tally?.required ?? active.required_points ?? 8}</small></div>
              <div class="dial-label">confirm weight</div>
            </div>
          </div>
          <div class="radar-controls">
            <button on:click={() => select((activeIdx - 1 + pending.length) % pending.length)} aria-label="Previous pending">
              <Icon name="arrow" size={14} />
            </button>
            <button on:click={() => select((activeIdx + 1) % pending.length)} aria-label="Next pending">
              <span style="display:inline-block; transform: rotate(180deg);"><Icon name="arrow" size={14} /></span>
            </button>
          </div>
          <div class="radar-foot">no {tally?.no ?? 0}</div>
        </div>
      </div>
    </section>
  {:else}
    <div class="panel edge empty-panel" style="margin-top: 28px;">
      <div class="empty-orb"><i></i></div>
      <h2 class="h2" style="margin-top: 14px;">Nothing pending.</h2>
      <div class="eyebrow" style="margin-top: 8px;">the radar is clean</div>
      <div class="empty-actions">
        <a class="btn" href="/app/board"><Icon name="plus" size={15} /> Post a change</a>
        <a class="btn ghost" href="/app/roadmap"><Icon name="road" size={15} /> Open the road</a>
      </div>
    </div>
  {/if}

  {#if verified.length > 0}
    <div class="panel edge sealed">
      <div class="sealed-orb"><Icon name="check" size={30} /></div>
      <div class="eyebrow" style="margin-top: 16px;">quorum reached</div>
      <h2 class="h2" style="margin-top: 8px;">{verified.length} signal{verified.length === 1 ? "" : "s"} waiting for a block.</h2>
      <div class="radar-foot">mining seals verified events — one block at a time</div>
    </div>
  {/if}

  {#if pending.length > 0 || verified.length > 0}
    <section class="feed-section">
      <div class="section-head">
        <div>
          <div class="eyebrow">signal list</div>
          <h2 class="h2">On the wire.</h2>
        </div>
        <a class="btn link" href="/app/roadmap">Open road →</a>
      </div>
      <div class="signal-list">
        {#each [...pending.slice(0, 5), ...verified.slice(0, 4)].slice(0, 8) as ev, i}
          <div class="signal-row">
            <div class="signal-time">{clock(ev.event_time) || ev.event_time?.slice(0, 5)}</div>
            <div class="signal-dot" class:done={ev.status === "verified"}><i></i></div>
            <div style="min-width: 0;">
              <span class="signal-venue">{ev.venue}</span>
              <span class="signal-title">{ev.title}</span>
            </div>
            <div class="signal-when">{prettyDay(ev.event_date)} · {ev.status === "verified" ? "sealed" : "pending"}</div>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <div class="feed-cols">
    <div>
      <div class="eyebrow">pending queue</div>
      <h2 class="h2" style="margin-top: 8px;">Waiting on weight.</h2>
      {#if pending.length === 0}
        <div class="notice" style="margin-top: 18px;">No pending changes. The board is open.</div>
      {:else}
        <div class="signal-list">
          {#each pending.slice(0, 6) as ev, i}
            <button class="signal-row" on:click={() => select(i)} style="width: 100%; border-left: none; border-right: none; border-bottom: none; background: transparent; text-align: left; cursor: pointer;">
              <div class="signal-time">{clock(ev.event_time) || ev.event_time?.slice(0, 5)}</div>
              <div class="signal-dot"><i></i></div>
              <div style="min-width: 0;">
                <span class="signal-venue">{ev.venue}</span>
                <span class="signal-title">{ev.title}</span>
              </div>
              <div class="signal-when">{prettyDay(ev.event_date)}</div>
            </button>
          {/each}
        </div>
      {/if}
    </div>

    <div>
      <div class="eyebrow">leaders</div>
      <h2 class="h2" style="margin-top: 8px;">Grid winners.</h2>
      <div class="panel leader-panel" style="margin-top: 18px;">
        {#if leaders.length === 0}
          <div class="leader-empty"><Icon name="blocks" size={28} /><span>No blocks yet.</span></div>
        {:else}
          {#each leaders as row, i}
            <div class="leader-row">
              <div class="leader-rank">{String(i + 1).padStart(2, "0")}</div>
              <div class="leader-name">@{row.nickname}</div>
              <div class="leader-score">{row.wins} wins</div>
            </div>
          {/each}
        {/if}
      </div>
    </div>
  </div>

  <div class="dock">
    <a href="/app/roadmap"><b>Road</b><span>map every hall</span></a>
    <a href="/app/board"><b>Board</b><span>post a timetable change</span></a>
    <a href="/app/mining"><b>Mine</b><span>grind the next block</span></a>
  </div>
</div>
