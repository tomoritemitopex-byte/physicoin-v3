<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { getCurrentRound, getRounds, getStats, verifyChain } from "$lib/api";
  import { shortHex, timeLeft } from "$lib/format";

  let round: any = null;
  let rounds: any[] = [];
  let chain: any = null;
  let stats: any = null;
  let left = 0;
  let loading = true;
  let refreshing = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  let tickCount = 0;

  async function load() {
    const [r, list, c, s] = await Promise.all([
      getCurrentRound().catch(() => null),
      getRounds(12).catch(() => []),
      verifyChain(500).catch(() => null),
      getStats().catch(() => null),
    ]);
    if (r) {
      round = r;
      left = Number(r.ends_in_secs || 0);
    }
    rounds = list;
    chain = c;
    stats = s;
    loading = false;
    refreshing = false;
  }

  function tick() {
    tickCount += 1;
    if (left > 0) {
      left -= 1;
      return;
    }
    if (tickCount % 5 === 0 && !refreshing) {
      refreshing = true;
      void load();
    }
  }

  onMount(() => {
    void load();
    timer = setInterval(tick, 1000);
    return () => {
      if (timer) clearInterval(timer);
    };
  });
</script>

<div class="page page--wide">
  <div class="page-head">
    <div>
      <div class="eyebrow"><span class="pulse-dot"></span> live chain · auto-refresh</div>
      <h1 class="page-title">The chain,<br /><em>alive.</em></h1>
    </div>
    <div class="head-stats">
      <div class="head-stat"><small>next block</small><b>{round ? timeLeft(left) : "—"}</b></div>
      <div class="head-stat"><small>round</small><b class="accent">{round?.round ?? "—"}</b></div>
      <div class="head-stat"><small>chain</small><b class:violet-text={chain && !chain.valid}>{chain ? (chain.valid ? "valid" : "broken") : "—"}</b></div>
    </div>
  </div>

  <div class="panel edge" style="margin-top: 26px; padding: 30px;">
    <div class="eyebrow">current round</div>
    <div class="live-number">{round?.round ?? "—"}</div>
    <div class="radar-foot" style="font-size: 11px;">{round ? `${round.status} · order ${round.lattice_order} · difficulty ${round.difficulty} · +${round.reward} $PHY` : "connecting…"}</div>
  </div>

  <div class="live-metrics">
    <div class="live-metric"><small>leader ticket</small><b>{round?.leader?.ticket ? shortHex(round.leader.ticket, 8, 6) : "open"}</b></div>
    <div class="live-metric"><small>leader score</small><b>{round?.leader?.score ?? "—"}</b></div>
    <div class="live-metric"><small>wallets</small><b>{stats?.users ?? "—"}</b></div>
    <div class="live-metric"><small>signals</small><b>{stats?.events ?? "—"}</b></div>
    <div class="live-metric"><small>votes</small><b>{stats?.verifications ?? "—"}</b></div>
    <div class="live-metric"><small>blocks checked</small><b>{chain?.checked ?? "—"}</b></div>
  </div>

  <section class="section" style="border-top: none; padding-top: 34px;">
    <div class="section-head">
      <div>
        <div class="eyebrow">recent blocks</div>
        <h2 class="h2">What just sealed.</h2>
      </div>
      <div class="field-row">
        <a class="btn small ghost" href="/app/rounds"><Icon name="blocks" size={13} /> explorer</a>
        <a class="btn small" href="/app/mining"><Icon name="bolt" size={13} /> mine now</a>
      </div>
    </div>

    {#if loading}
      <div class="notice" style="margin-top: 16px;">Reading chain…</div>
    {:else if rounds.length === 0}
      <div class="panel empty-panel">
        <div class="empty-orb"><i></i></div>
        <h2 class="h3" style="margin-top: 12px;">No blocks yet.</h2>
      </div>
    {:else}
      <div class="block-stream">
        {#each rounds as r (r.number)}
          <div class="block-card">
            <div class="road-event-top">
              <span>#{r.number}</span>
              <span class:accent={r.status === "closed"} class:violet-text={r.status !== "closed"}>{r.status}</span>
            </div>
            <b style="display: block; margin-top: 8px;">{r.winner ? `@${r.winner}` : "empty"}</b>
            <small>{r.winning_score != null ? `score ${r.winning_score}` : "no ticket"} · {r.tx_count ?? 0} moves</small>
            <small style="color: rgba(0, 240, 255, 0.6);">{shortHex(r.winning_ticket, 10, 6)}</small>
          </div>
        {/each}
      </div>
    {/if}
  </section>

  <div class="panel" style="margin-top: 10px;">
    <div class="panel-head"><span>chain verification</span><span class="tag">{chain ? `${chain.checked} checked` : "—"}</span></div>
    <div class="panel-body">
      {#if chain?.valid}
        <div class="notice good"><Icon name="check" size={14} /> Consecutive blocks link through their winning tickets.</div>
      {:else if chain}
        <div class="notice error"><Icon name="close" size={14} /> Chain break found at round {chain.brokenAt}.</div>
      {:else}
        <div class="notice">Chain check unavailable right now.</div>
      {/if}
    </div>
  </div>
</div>
