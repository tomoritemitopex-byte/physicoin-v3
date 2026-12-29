<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { getCurrentRound, getMiningDashboard, mine } from "$lib/api";
  import { profile, token } from "$lib/session";
  import { explainCode, shortHex, timeLeft } from "$lib/format";

  let round: any = null;
  let dash: any = null;
  let left = 0;
  let busy = false;
  let refreshing = false;
  let msg = "";
  let msgKind: "good" | "error" | "" = "";
  let timer: ReturnType<typeof setInterval> | undefined;
  let tickCount = 0;

  $: remaining = left > 0 && round ? Math.min(1, left / 120) : 0;
  $: dashArray = 653.45;
  $: dashOffset = dashArray * (1 - remaining);
  $: closing = round && left <= 24;

  async function loadRound() {
    try {
      round = await getCurrentRound();
      left = Number(round.ends_in_secs || 0);
    } catch {}
  }

  async function loadDash() {
    if (!$profile || !$token) {
      dash = null;
      return;
    }
    try {
      dash = await getMiningDashboard($profile.id, $token);
      if (dash?.balance !== undefined) {
        profile.update((p) => (p ? { ...p, mining_balance: dash.balance } : p));
      }
    } catch (e: any) {
      if (e?.status === 401 || e?.code === "NO_TOKEN" || e?.code === "REVOKED" || e?.code === "BAD_TOKEN") {
        dash = null;
      }
    }
  }

  async function loadAll() {
    await Promise.all([loadRound(), loadDash()]);
  }

  async function submitMine() {
    if (!$token || !$profile) {
      msg = "Unlock your wallet on Profile first.";
      msgKind = "error";
      return;
    }
    busy = true;
    msg = "";
    msgKind = "";
    try {
      const res = await mine($profile.id, $token);
      msg = `Ticket accepted · round ${res.round} · ${shortHex(res.leader?.ticket || "", 8, 6)}`;
      msgKind = "good";
      await loadAll();
    } catch (e: any) {
      msg = explainCode(e?.code || "", e?.status || 0, e?.message || "Mining failed.");
      msgKind = "error";
      if (e?.code === "ROUND_CLOSED" || e?.message?.includes("closed")) await loadRound();
    } finally {
      busy = false;
    }
  }

  async function tick() {
    if (!round) {
      await loadRound();
      return;
    }
    if (left > 0) left -= 1;
    tickCount += 1;
    if (left <= 0 && !refreshing) {
      refreshing = true;
      await loadAll();
      refreshing = false;
    } else if (tickCount % 5 === 0 && !busy) {
      await loadDash();
      if (tickCount % 10 === 0) await loadRound();
    }
  }

  onMount(() => {
    void loadAll();
    timer = setInterval(() => void tick(), 1000);
    return () => {
      if (timer) clearInterval(timer);
    };
  });
</script>

<div class="page page--wide">
  <div class="page-head">
    <div>
      <div class="eyebrow"><span class="pulse-dot"></span> PhysiChain · round mining</div>
      <h1 class="page-title">Mine the<br /><em>next block.</em></h1>
    </div>
    <div class="head-stats">
      <div class="head-stat"><small>round</small><b>{round?.round ?? "—"}</b></div>
      <div class="head-stat"><small>order</small><b class="accent">{round?.lattice_order ?? "—"}</b></div>
      <div class="head-stat"><small>reward</small><b>1 <span>$PHY</span></b></div>
    </div>
  </div>

  <div class="mine-layout">
    <section class="panel edge mine-stage" class:closing={closing}>
      <div class="mine-dial">
        <svg viewBox="0 0 240 240" aria-hidden="true">
          <circle cx="120" cy="120" r="104" fill="none" stroke="rgba(27,38,53,0.95)" stroke-width="2" />
          <circle
            cx="120" cy="120" r="104" fill="none"
            stroke={closing ? "#b794ff" : "#00f0ff"} stroke-width="3" stroke-linecap="round"
            stroke-dasharray={dashArray} stroke-dashoffset={dashOffset}
            style="transition: stroke-dashoffset 900ms linear, stroke 300ms ease;"
          />
          <circle cx="120" cy="120" r="88" fill="none" stroke="rgba(0,240,255,0.12)" stroke-dasharray="2 8" />
        </svg>
        <div class="mine-dial-center">
          <div class="mine-time">{round ? timeLeft(left) : "--:--"}</div>
          <div class="eyebrow" style="margin-top: 8px;">{closing ? "closing" : "open round"}</div>
        </div>
      </div>

      <div class="mine-entries">
        {#if dash}
          {dash.submits_this_round ?? 0}/25 tickets this round
        {:else}
          round {round?.round ?? "—"} · one winner
        {/if}
      </div>

      <div class="mine-cta">
        <button class="btn wide" on:click={submitMine} disabled={busy || !round}>
          {#if busy}
            grinding…
          {:else}
            <Icon name="bolt" size={15} /> Mine · submit ticket
          {/if}
        </button>
      </div>
      <div class="mine-hint">lowest ticket wins · ties to earliest · one winner per round</div>

      <div class="panel mine-msg {msgKind}" style="margin-top: 22px; width: 100%; max-width: 420px;">
        {#if msg}
          <Icon name={msgKind === "error" ? "lock" : "check"} size={16} />
          <span>{msg}</span>
        {:else if !$token}
          <Icon name="lock" size={16} />
          <span>Wallet locked. <a href="/app/profile" style="color: var(--cyan);">Unlock on Profile</a> to mine.</span>
        {:else}
          <Icon name="hash" size={16} />
          <span>{round?.leader ? `Leader ticket ${shortHex(round.leader.ticket, 8, 6)} · score ${round.leader.score}` : "Open field. First eligible ticket leads."}</span>
        {/if}
      </div>
    </section>

    <div class="mine-side">
      <section class="panel edge--violet panel">
        <div class="panel-head">
          <span>wallet</span>
          <span class="tag">{$profile ? `@${$profile.nickname}` : "locked"}</span>
        </div>
        <div class="metric-grid">
          <div class="metric">
            <div class="metric-label">balance</div>
            <div class="metric-value cyan">{dash?.balance ?? $profile?.mining_balance ?? "0"} <span style="font-size: 11px; color: var(--faint);">$PHY</span></div>
          </div>
          <div class="metric">
            <div class="metric-label">rounds won</div>
            <div class="metric-value">{dash?.stats?.rounds_won ?? 0}</div>
          </div>
          <div class="metric">
            <div class="metric-label">accepted tickets</div>
            <div class="metric-value">{dash?.stats?.accepted_proofs ?? 0}</div>
          </div>
          <div class="metric">
            <div class="metric-label">best score</div>
            <div class="metric-value">{dash?.stats?.best_score ?? "—"}</div>
          </div>
          <div class="metric metric-wide">
            <div class="metric-label">your ticket this round</div>
            <div class="metric-value small">{dash?.current_ticket ? shortHex(dash.current_ticket, 14, 10) : "none yet"}</div>
            <div class="bar"><i style="width: {Math.min(100, ((dash?.submits_this_round ?? 0) / 25) * 100)}%"></i></div>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <span>receipts</span>
          <span class="tag">{dash?.receipts?.length ?? 0}</span>
        </div>
        <div class="panel-body">
          {#if !$token}
            <div class="leader-empty"><Icon name="lock" size={24} /><span>Unlock to see receipts.</span></div>
          {:else if !dash?.receipts?.length}
            <div class="leader-empty"><span>No rounds won yet.</span></div>
          {:else}
            {#each dash.receipts.slice(0, 6) as r}
              <div class="receipt-row">
                <span class="faint">#{r.round}</span>
                <span class="dim">score {r.score}</span>
                <b>+{r.reward} $PHY</b>
              </div>
            {/each}
          {/if}
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <span>chain</span>
          <span class="tag">prev hash</span>
        </div>
        <div class="panel-body">
          <div class="mono tiny dim" style="overflow-wrap: anywhere;">{round?.prev_hash || "GENESIS"}</div>
          <div class="hairline" style="margin: 14px 0;"></div>
          <div class="field-row">
            <a class="btn small ghost" href="/app/rounds"><Icon name="blocks" size={13} /> rounds</a>
            <a class="btn small ghost" href="/live"><Icon name="live" size={13} /> live</a>
          </div>
        </div>
      </section>
    </div>
  </div>
</div>
