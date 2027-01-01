<script lang="ts">
  import { onMount } from "svelte";

  type Round = {
    round: number;
    ends_in_secs: number;
    reward?: number;
    leader?: { user_id: string; score: number; ticket: string } | null;
    status: string;
    lattice_order: number;
    difficulty: number;
    prev_hash: string;
  };

  type Receipt = {
    round: number | string | null;
    reward: string | number;
    score: number;
    nonce: string | number;
    created_at: string;
  };

  type Dash = {
    balance?: string;
    current_ticket?: string | null;
    current_round?: number | null;
    submits_this_round?: number;
    receipts?: Receipt[];
    stats?: {
      accepted_proofs: number;
      total_rewards: string;
      best_score: number;
      rounds_won: number;
    };
  };

  function readProfile(): { uid: string | null; handle: string } {
    try {
      const p = JSON.parse(localStorage.getItem("physi_profile") || "null");
      return { uid: p?.id || null, handle: p?.nickname || "" };
    } catch {
      return { uid: null, handle: "" };
    }
  }
  function readSession(): string {
    try {
      return localStorage.getItem("physi_session") || "";
    } catch {
      return "";
    }
  }
  function clock(secs: number): string {
    const s = Math.max(0, Math.floor(secs));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  function shortHash(h: string): string {
    if (!h || h === "GENESIS") return "GENESIS";
    if (h.length <= 16) return h;
    return `${h.slice(0, 8)}…${h.slice(-4)}`;
  }
  function stamp(iso: string): string {
    return String(iso || "").replace("T", " ").slice(0, 16);
  }

  let hydrated = false;
  let uid: string | null = null;
  let session = "";
  let round: Round | null = null;
  let dash: Dash | null = null;
  let left = 0;
  let loading = true;
  let loadError = "";
  let busy = false;
  let pulsed = false;
  let msg = "";
  let msgKind: "info" | "success" | "error" = "info";
  let alive = true;
  let pulseTimer: ReturnType<typeof setTimeout> | null = null;

  async function load(opts?: { silent?: boolean }) {
    if (!opts?.silent) loading = true;
    loadError = "";
    try {
      const rr = await fetch("/api/mining?round=current", { cache: "no-store" });
      const rj = await rr.json().catch(() => ({}));
      if (alive && rj?.ok) {
        round = {
          round: Number(rj.round) || 0,
          ends_in_secs: Number(rj.ends_in_secs) || 0,
          reward: Number(rj.reward) || 1,
          leader: rj.leader || null,
          status: String(rj.status || ""),
          lattice_order: Number(rj.lattice_order) || 0,
          difficulty: Number(rj.difficulty) || 0,
          prev_hash: String(rj.prev_hash || "GENESIS"),
        };
        left = Math.max(0, Number(rj.ends_in_secs) || 0);
      } else if (!rr.ok) {
        throw new Error(rj?.message || "Round unavailable.");
      }

      const id = readProfile().uid;
      const tok = readSession();
      if (id && tok) {
        const dr = await fetch(`/api/mining?user_id=${encodeURIComponent(id)}`, {
          headers: { authorization: `Bearer ${tok}` },
          cache: "no-store",
        });
        const dj = await dr.json().catch(() => ({}));
        if (alive && dr.ok && dj?.ok) {
          dash = {
            balance: dj.balance,
            current_ticket: dj.current_ticket || null,
            current_round: dj.current_round ?? null,
            submits_this_round: Number(dj.submits_this_round) || 0,
            receipts: Array.isArray(dj.receipts) ? dj.receipts : [],
            stats: {
              accepted_proofs: Number(dj.stats?.accepted_proofs) || 0,
              total_rewards: String(dj.stats?.total_rewards ?? "0"),
              best_score: Number(dj.stats?.best_score) || 0,
              rounds_won: Number(dj.stats?.rounds_won) || 0,
            },
          };
        }
      } else if (alive) {
        dash = null;
      }
    } catch (e) {
      if (alive) loadError = e instanceof Error ? e.message : "Could not load the round.";
    } finally {
      if (alive) loading = false;
    }
  }

  onMount(() => {
    alive = true;
    const p = readProfile();
    uid = p.uid;
    session = readSession();
    hydrated = true;
    load();
    const poll = setInterval(() => load({ silent: true }), 15000);
    const tick = setInterval(() => {
      if (left <= 1) {
        left = 0;
        load({ silent: true });
      } else {
        left = left - 1;
      }
    }, 1000);
    return () => {
      alive = false;
      clearInterval(poll);
      clearInterval(tick);
      if (pulseTimer) clearTimeout(pulseTimer);
    };
  });

  $: stats = dash?.stats ?? { accepted_proofs: 0, total_rewards: "0", best_score: 0, rounds_won: 0 };
  $: submits = dash?.submits_this_round ?? 0;
  $: receipts = dash?.receipts ?? [];
  $: locked = hydrated && !!uid && !session;

  async function mine() {
    if (!uid) {
      msgKind = "error";
      msg = "Create a handle on Profile first.";
      return;
    }
    if (!session) {
      msgKind = "error";
      msg = "Unlock your wallet on Profile, then come back.";
      return;
    }
    busy = true;
    msgKind = "info";
    msg = "Grinding 64 tickets and keeping your best…";
    try {
      const r = await fetch("/api/mining", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${session}` },
        body: JSON.stringify({ user_id: uid }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        msgKind = "success";
        msg = "Ticket submitted — a ticket is not a win. Lowest ticket at close takes the round.";
        pulsed = true;
        if (pulseTimer) clearTimeout(pulseTimer);
        pulseTimer = setTimeout(() => (pulsed = false), 1500);
        await load({ silent: true });
      } else {
        msgKind = "error";
        msg = String(j?.message || "No ticket this time — try again.");
      }
    } catch {
      msgKind = "error";
      msg = "Network error — try again.";
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head>
  <title>Mine — PHYSI</title>
</svelte:head>

<div class="tally-stage tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
  <div class="flex flex-wrap items-end justify-between gap-4">
    <div>
      <p class="kicker stage-kicker">ONE TAP · ONE TICKET · LOWEST WINS</p>
      <h1 class="mt-1.5 font-display text-[40px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[58px]">
        <span class="sm:hidden">MINE.</span>
        <span class="hidden sm:inline">
          MINE{round ? ` · ROUND ${round.round}` : loading ? " · ROUND …" : " · ROUND —"}
        </span>
      </h1>
      <p class="mt-2 max-w-[600px] text-sm leading-relaxed text-paper2/78">
        Tap once — we grind 64 tickets and keep your best.
        <span class="font-semibold text-ink">Lower ticket wins</span> when the round closes.
      </p>
      <p class="mt-1 font-mono text-[9px] leading-relaxed text-paper2/60">Posting a venue change also grinds a ticket.</p>
    </div>
    <div class="text-right">
      <p class="font-display text-[46px] font-bold leading-[0.9] text-ink sm:text-[54px]">{clock(left)}</p>
      <p class="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-paper2/65">
        ENDS IN · {submits}/25 ENTRIES USED
      </p>
    </div>
  </div>

  <div class="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_430px] lg:items-start">
    <div class="flex min-w-0 flex-col gap-4">
      <div class="tally-card tally-rise p-4 sm:p-5">
        <p class="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">ROUND CONSOLE</p>
        <div class="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
          <div class="num-object min-w-0 p-2.5 sm:p-3">
            <p class="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">ROUND</p>
            <p class="mt-1 font-display text-[24px] font-bold leading-[0.9] text-ink sm:text-[30px]">
              {round ? round.round : "—"}
            </p>
            <p class="mt-1 font-mono text-[8px] text-sage-ink">{round ? "● LIVE" : "SYNCING"}</p>
          </div>
          <div class="num-object min-w-0 p-2.5 sm:p-3">
            <p class="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">ENDS IN</p>
            <p class="mt-1 font-display text-[24px] font-bold leading-[0.9] text-ink sm:text-[30px]">{clock(left)}</p>
            <p class="mt-1 font-mono text-[8px] text-muted">{submits}/25 entries used</p>
          </div>
          <div class="num-object min-w-0 p-2.5 sm:p-3">
            <p class="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">BAR TO BEAT</p>
            <p class="mt-1 font-display text-[24px] font-bold leading-[0.9] text-ink sm:text-[30px]">
              {round ? round.difficulty : "—"}
            </p>
            <p class="mt-1 font-mono text-[8px] text-muted">lower ticket wins</p>
          </div>
        </div>

        <hr class="tally-rule my-4" />

        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="max-w-full sm:max-w-[360px]">
            <h2 class="font-display text-[22px] font-bold leading-none text-ink">Tap to mine</h2>
            <p class="mt-2 text-[12px] leading-relaxed text-muted">
              We deal 64 behind the tap and keep your best. Lowest ticket at close takes the round.
            </p>
          </div>
          <button
            onclick={mine}
            disabled={busy || loading || (hydrated && submits >= 25)}
            class={`tally-btn w-full sm:w-[280px] ${busy ? "is-pressing" : ""}`}
          >
            {busy ? "GRINDING…" : submits >= 25 && uid ? "ENTRY LIMIT REACHED" : "MINE THIS ROUND"}
          </button>
        </div>

        <div class="mt-4 grid gap-2 sm:grid-cols-2">
          <div class="border border-border bg-paper p-3">
            <p class="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">YOUR TICKET</p>
            <p class="mt-1 truncate font-mono text-[12px] font-semibold text-ink" title={dash?.current_ticket || ""}>
              {dash?.current_ticket ? shortHash(dash.current_ticket) : "—"}
            </p>
            <p class="mt-0.5 text-[11px] text-muted">
              {dash?.current_ticket ? "Lowest wins — tap to improve" : "No ticket yet this round"}
            </p>
          </div>
          <div class="border border-border bg-paper p-3">
            <p class="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">LEADER TICKET</p>
            <p class="mt-1 truncate font-mono text-[12px] font-semibold text-ink" title={round?.leader?.ticket || ""}>
              {round?.leader?.ticket ? shortHash(round.leader.ticket) : "—"}
            </p>
            <p class="mt-0.5 text-[11px] text-muted">
              {round?.leader?.ticket ? "Current best — beat it" : "No entry yet"}
            </p>
          </div>
        </div>

        {#if msg}
          <div
            role="status"
            aria-live="polite"
            class={`mt-3 border px-3 py-2.5 font-mono text-[11px] leading-relaxed ${
              msgKind === "error"
                ? "border-primary bg-primary/10 text-primary"
                : msgKind === "success"
                  ? "border-sage-ink bg-sage/15 text-sage-ink"
                  : "border-border bg-paper text-ink"
            }`}
          >
            {msg}
            {#if msgKind === "success"}
              <a href="/live" class="font-semibold underline">watch the chain →</a>
            {/if}
          </div>
        {/if}

        {#if locked}
          <p class="mt-3 border border-border bg-paper px-3 py-2 font-mono text-[10px] text-primary">
            Wallet locked — <a href="/app/profile" class="underline">unlock on Profile</a> to mine.
          </p>
        {/if}
        {#if loadError}
          <p class="mt-3 flex items-center justify-between gap-2 border border-primary bg-primary/10 px-3 py-2 font-mono text-[10px] text-primary">
            <span>{loadError}</span>
            <button onclick={() => load()} class="font-semibold underline">Retry</button>
          </p>
        {/if}

        <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 font-mono text-[9px] text-muted">
          <span>Lower ticket wins · entries reset every round</span>
          <span class="tabular-nums">
            {stats.accepted_proofs} entries · {stats.rounds_won} wins · {stats.total_rewards} $PHY earned
          </span>
        </div>
      </div>

      <div class="tally-card-flat p-4">
        <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">REWARD · THIS ROUND</p>
        <p class="mt-2 text-[13px] leading-relaxed text-ink">
          If your ticket is lowest and reward eligibility is met, this round pays <strong>1 $PHY</strong> to your handle.
          Wallet balance is capped at <strong>10,000 $PHY</strong>; a capped wallet does not receive additional balance.
        </p>
        <p class="mt-2 font-mono text-[9px] leading-relaxed text-muted">
          If invited, the inviter receives a separate 0.5 $PHY first-win reward when actually paid. No XP, streak, difficulty,
          bar, or session bonus changes payout. Submitting a ticket does not mean you won.
        </p>
      </div>
    </div>

    <aside class="flex flex-col gap-4">
      <div class={`tally-block-stage ${pulsed ? "is-hit" : ""}`}>
        {#key round?.round ?? "idle"}
          <div class="tally-block" aria-hidden="true">
            <div class="tally-block-face tally-block-front">
              <p class="font-mono text-[8px] uppercase tracking-[0.16em] text-paper2/65">ONE EVENT · ONE BLOCK</p>
              <p class="font-display text-[32px] font-extrabold leading-[0.86] tracking-[-0.02em] text-ink">SEALED.</p>
              <div class="tally-seal">
                <span class="font-display text-[22px] font-extrabold leading-none">TRUE</span>
              </div>
            </div>
            <div class="tally-block-face tally-block-back"></div>
            <div class="tally-block-face tally-block-right"></div>
            <div class="tally-block-face tally-block-left"></div>
            <div class="tally-block-face tally-block-top"></div>
            <div class="tally-block-face tally-block-bottom"></div>
          </div>
        {/key}
        <div class="tally-block-caption">
          <p class="font-mono text-[8px] uppercase tracking-[0.14em] text-paper2/65">PREV CLOSED TICKET</p>
          <p class="mt-1 break-all font-mono text-[10px] text-ink">{round?.prev_hash || "GENESIS"}</p>
          <p class="mt-1.5 font-mono text-[8px] uppercase tracking-[0.1em] text-paper2/70">Voting confirms · Mining seals</p>
        </div>
      </div>

      <div class="tally-card-flat tally-rise p-4">
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink">RECEIPTS</h2>
          <span class="tally-tag tally-tag-ink">{receipts.length} SAVED</span>
        </div>
        {#if receipts.length === 0}
          <p class="mt-3 border border-dashed border-border bg-paper px-4 py-5 text-center font-mono text-[10px] leading-relaxed text-muted">
            No receipts yet — your first tap that clears the bar lands here.
          </p>
        {:else}
          <div class="mt-2 flex flex-wrap gap-2">
            {#each receipts as rc, i (`${rc.round}-${rc.nonce}-${i}`)}
              <div class="receipt-chip">
                <span class="font-semibold text-accent">{rc.round != null ? `R${rc.round}` : "CLAIM"}</span>
                <span class="text-muted">{stamp(rc.created_at)}</span>
                <span class="font-semibold text-sage-ink">+{rc.reward} $PHY</span>
              </div>
            {/each}
          </div>
        {/if}
        <p class="mt-3 font-mono text-[8px] leading-relaxed text-muted">
          Every ticket is checked on the server — nothing is trusted from the browser.
        </p>
      </div>
    </aside>
  </div>
</div>
