<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { getLeaders, getRecentWins, getRound, getRounds, verifyChain as verifyChainApi } from "$lib/api";
  import { prettyDay, shortHex } from "$lib/format";

  let rounds: any[] = [];
  let leaders: any[] = [];
  let wins: any[] = [];
  let chain: any = null;
  let loading = true;
  let selectedNum: number | null = null;
  let detail: any = null;
  let detailLoading = false;

  async function load() {
    const [r, l, w, c] = await Promise.all([
      getRounds(40).catch(() => []),
      getLeaders(3).catch(() => []),
      getRecentWins(10).catch(() => []),
      verifyChainApi(200).catch(() => null),
    ]);
    rounds = r;
    leaders = l;
    wins = w;
    chain = c;
    loading = false;
  }

  async function toggleRound(n: number) {
    if (selectedNum === n) {
      selectedNum = null;
      detail = null;
      return;
    }
    selectedNum = n;
    detail = null;
    detailLoading = true;
    try {
      detail = await getRound(n);
    } catch (e: any) {
      detail = { error: e?.message || "Could not load round." };
    } finally {
      detailLoading = false;
    }
  }

  onMount(() => {
    void load();
  });

  $: closed = rounds.filter((r) => r.status === "closed").length;
  $: withTicket = rounds.filter((r) => r.winning_ticket).length;
</script>

<div class="page page--wide">
  <div class="page-head">
    <div>
      <div class="eyebrow"><span class="pulse-dot"></span> PhysiChain explorer</div>
      <h1 class="page-title">Every block<br /><em>leaves a ticket.</em></h1>
    </div>
    <div class="head-stats">
      <div class="head-stat"><small>rounds shown</small><b>{rounds.length}</b></div>
      <div class="head-stat"><small>sealed</small><b class="accent">{closed}</b></div>
      <div class="head-stat"><small>winning tickets</small><b class="violet-text">{withTicket}</b></div>
      <div class="head-stat"><small>chain</small><b class:accent={chain?.valid}>{chain ? (chain.valid ? "valid" : "broken") : "—"}</b></div>
    </div>
  </div>

  <section class="panel edge leaders-panel">
    <div class="panel-head">
      <span>top wallets</span>
      <span class="tag">round wins</span>
    </div>
    {#if leaders.length === 0}
      <div class="leader-empty"><Icon name="blocks" size={28} /><span>No winners yet. The first block is open.</span></div>
    {:else}
      <div class="leader-strip">
        {#each leaders as row, i}
          <div class="leader-cell">
            <div class="leader-rank">{String(i + 1).padStart(2, "0")}</div>
            <div class="leader-name" style="flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">@{row.nickname}</div>
            <div class="leader-score">{row.wins} wins</div>
          </div>
        {/each}
      </div>
    {/if}
  </section>

  <div class="split" style="margin-top: 30px; align-items: start;">
    <div>
      {#if loading}
        <div class="panel" style="padding: 34px; text-align: center;"><span class="mono faint">reading chain…</span></div>
      {:else if rounds.length === 0}
        <div class="panel empty-panel"><div class="empty-orb"><i></i></div><h2 class="h3" style="margin-top: 12px;">No blocks yet.</h2></div>
      {:else}
        <div class="spine">
          {#each rounds as r (r.number)}
            <div class="spine-item">
              <span class="spine-dot" class:closed={r.status === "closed"}></span>
              <div class="round-card" class:open={selectedNum === r.number}>
                <button class="round-head" on:click={() => toggleRound(r.number)} aria-expanded={selectedNum === r.number}>
                  <span class="round-num">#{r.number}</span>
                  <span class="round-who">
                    <b>{r.winner ? `@${r.winner}` : r.status === "closed" ? "empty block" : "open round"}</b>
                    <span>{r.winning_score != null ? `score ${r.winning_score}` : r.status === "closed" ? "no winner" : "mining"} · {r.tx_count ?? 0} moves</span>
                  </span>
                  <span class="round-reward">+{r.reward ?? "1"} $PHY</span>
                  <span class="round-score mono tiny faint">{shortHex(r.winning_ticket, 7, 5)}</span>
                  <span class="round-plus">{selectedNum === r.number ? "−" : "+"}</span>
                </button>

                {#if selectedNum === r.number}
                  <div class="round-detail">
                    {#if detailLoading}
                      <div class="notice">Reading block #{r.number}…</div>
                    {:else if detail?.error}
                      <div class="notice error">{detail.error}</div>
                    {:else if detail?.block}
                      {@const b = detail.block}
                      <div class="link-grid">
                        <div class="link-box"><small>prev hash</small><b title={b.prev_hash}>{shortHex(b.prev_hash, 12, 8)}</b></div>
                        <div class="link-box"><small>winning ticket</small><b title={b.winning_ticket}>{shortHex(b.winning_ticket, 12, 8)}</b></div>
                        <div class="link-box"><small>tx root</small><b title={b.tx_root}>{shortHex(b.tx_root, 12, 8)}</b></div>
                      </div>

                      <div class="round-facts">
                        <span>status <b>{b.status}</b></span>
                        <span>order <b>{b.lattice_order}</b></span>
                        <span>difficulty <b>{b.difficulty}</b></span>
                        <span>moves <b>{b.tx_count ?? 0}</b></span>
                        <span>reward <b>{b.reward ?? "1"} $PHY</b></span>
                        {#if b.closed_at}<span>closed <b>{prettyDay(b.closed_at)}</b></span>{/if}
                      </div>

                      {#if detail.txs?.length}
                        <div>
                          <div class="eyebrow">sealed events</div>
                          <ul class="tx-list">
                            {#each detail.txs as tx}
                              <li><b>{tx.title}</b><span class="faint">{tx.venue} · {prettyDay(tx.event_date)}</span></li>
                            {/each}
                          </ul>
                        </div>
                      {/if}

                      {#if detail.lattice_preview?.length}
                        <div>
                          <div class="eyebrow">winning lattice · order {detail.lattice_order}</div>
                          <div class="lattice-grid" style={`grid-template-columns: repeat(${detail.lattice_order || 6}, minmax(0, 1fr));`}>
                            {#each detail.lattice_preview as cell}
                              <div class="lattice-cell">
                                <small>{cell.period}</small>
                                <b>{cell.hall}</b>
                              </div>
                            {/each}
                          </div>
                        </div>
                      {/if}
                    {/if}
                  </div>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <aside class="stack">
      <section class="panel edge">
        <div class="panel-head">
          <span>chain check</span>
          <span class="tag">{chain ? `${chain.checked} blocks` : "—"}</span>
        </div>
        <div class="panel-body">
          {#if !chain}
            <div class="notice">Could not reach the chain.</div>
          {:else if chain.valid}
            <div class="notice good"><Icon name="check" size={14} /> Every checked block links to the last winning ticket.</div>
          {:else}
            <div class="notice error"><Icon name="close" size={14} /> Broken at block {chain.brokenAt}.</div>
          {/if}
          <div class="tiny faint" style="margin-top: 10px;">prev hash = previous winning ticket; empty rounds carry the last ticket forward.</div>
        </div>
      </section>

      <section class="panel edge--violet">
        <div class="panel-head">
          <span>recent wins</span>
          <span class="tag violet">{wins.length}</span>
        </div>
        <div class="panel-body">
          {#if wins.length === 0}
            <div class="leader-empty"><span>No winning tickets yet.</span></div>
          {:else}
            {#each wins as w}
              <div class="receipt-row">
                <span class="faint">#{w.number}</span>
                <span class="mono" style="overflow: hidden; text-overflow: ellipsis;">@{w.winner || "unknown"} · {shortHex(w.winning_ticket, 6, 4)}</span>
                <b>{w.winning_score ?? "—"}</b>
              </div>
            {/each}
          {/if}
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><span>doors</span><span class="tag">verify</span></div>
        <div class="panel-body" style="display: grid; gap: 8px;">
          <a class="btn small ghost" href="/live"><Icon name="live" size={13} /> Live chain</a>
          <a class="btn small ghost" href="/app/schedule"><Icon name="calendar" size={13} /> Current grid</a>
          <a class="btn small ghost" href="/app/mining"><Icon name="pick" size={13} /> Mine a block</a>
        </div>
      </section>
    </aside>
  </div>
</div>
