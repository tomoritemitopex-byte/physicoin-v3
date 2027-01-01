<script lang="ts">
  import { onMount } from "svelte";
  import Seal from "$lib/components/Seal.svelte";

  type Me = {
    id: string;
    nickname: string;
    programme: string;
    level: string;
    mining_balance: string | number;
  };
  type Invitee = { id: string; nickname: string; created_at: string; rewarded?: boolean };
  type Invites = { invite_count: number; rewarded_count: number; earned: string; invites: Invitee[] };
  type Faucet = { votes: number; hoursLeft: number; eligible: boolean; drippedThisWeek: boolean; week: string };
  type Transfer = { id: string; from_user: string; amount: string | number; created_at: string };

  const PROGRAMMES = ["PHYS", "ANAT", "BIOCHEM", "MBBS", "PHARM", "NURS", "BMLS", "COMMED"];
  const LEVELS = ["100L", "200L", "300L", "400L", "500L", "600L"];

  function handleProblem(h: string): string | null {
    if (!h) return "Pick a handle.";
    if (h.length < 3) return "At least 3 characters.";
    if (h.length > 24) return "Keep it under 24 characters.";
    if (!/^[a-z0-9_]+$/.test(h)) return "Lowercase letters, numbers and _ only.";
    if (!h.includes("_")) return "Include an underscore — e.g. sam_07.";
    if (!/[0-9]/.test(h)) return "Include a digit — e.g. sam_07.";
    return null;
  }
  function shortTime(iso: string): string {
    return String(iso || "").replace("T", " ").slice(5, 16);
  }

  let hydrated = false;
  let origin = "";
  let me: Me | null = null;
  let session = "";
  let invites: Invites | null = null;
  let faucet: Faucet | null = null;
  let history: Transfer[] = [];
  let accountMsg = "";
  let lockMsg = "";
  let sendMsg = "";
  let busySignup = false;
  let busyLock = false;
  let busySend = false;
  let copied = false;
  let copyTimer: ReturnType<typeof setTimeout> | null = null;

  let nickname = "";
  let fullName = "";
  let programme = "PHYS";
  let level = "100L";
  let password = "";
  let to = "";
  let amount = "";

  async function loadProfile(id: string, tok: string) {
    try {
      const r = await fetch(`/api/profile?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok && j.user) {
        const u = j.user as Me;
        me = u;
        try {
          localStorage.setItem(
            "physi_profile",
            JSON.stringify({
              id: u.id,
              nickname: u.nickname,
              programme: u.programme,
              level: u.level,
              mining_balance: u.mining_balance,
            })
          );
        } catch {}
        if (j.invites) invites = j.invites;
      }
    } catch {}
    try {
      const fr = await fetch(`/api/faucet?user_id=${encodeURIComponent(id)}`, { cache: "no-store" });
      const fj = await fr.json().catch(() => ({}));
      if (fr.ok && fj.ok) {
        faucet = {
          votes: Number(fj.votes) || 0,
          hoursLeft: Number(fj.hoursLeft) || 0,
          eligible: !!fj.eligible,
          drippedThisWeek: !!fj.drippedThisWeek,
          week: String(fj.week || ""),
        };
      }
    } catch {}
    if (tok) {
      try {
        const hr = await fetch(`/api/wallet/send?user_id=${encodeURIComponent(id)}`, {
          headers: { authorization: `Bearer ${tok}` },
          cache: "no-store",
        });
        const hj = await hr.json().catch(() => ({}));
        if (hr.ok && hj.ok && Array.isArray(hj.transfers)) history = hj.transfers.slice(0, 10);
      } catch {}
    }
  }

  onMount(() => {
    origin = window.location.origin;
    let stored: Me | null = null;
    let tok = "";
    try {
      const raw = localStorage.getItem("physi_profile");
      stored = raw ? (JSON.parse(raw) as Me) : null;
      tok = localStorage.getItem("physi_session") || "";
    } catch {}
    me = stored;
    session = tok;
    hydrated = true;
    if (stored?.id) loadProfile(stored.id, tok);
    return () => {
      if (copyTimer) clearTimeout(copyTimer);
    };
  });

  $: balanceNum = Number(me?.mining_balance ?? 0) || 0;
  $: balanceText = `${balanceNum} $PHY`;
  $: capPct = Math.min(100, Math.max(2, (balanceNum / 10000) * 100));
  $: inviteLink = me && origin ? `${origin}/join?ref=${me.id}` : "";
  $: faucetText = !faucet
    ? "Loading faucet…"
    : faucet.drippedThisWeek
      ? "Dripped this ISO week — next drip next week."
      : faucet.eligible
        ? "Eligible now — one drip per ISO week."
        : `${faucet.votes}/3 votes · ${faucet.hoursLeft}h left before eligible.`;

  async function createHandle() {
    const problem = handleProblem(nickname);
    if (problem) {
      accountMsg = problem;
      return;
    }
    busySignup = true;
    accountMsg = "Creating…";
    try {
      const r = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          nickname,
          full_name: fullName || nickname,
          programme,
          level,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok && j.user) {
        const u = j.user as Me;
        me = u;
        try {
          localStorage.setItem("physi_profile", JSON.stringify(u));
        } catch {}
        accountMsg = "Handle created! Lock the wallet below to open a session.";
      } else {
        accountMsg = String(j.message || "Handle failed — try another.");
      }
    } catch {
      accountMsg = "Network error — try again.";
    } finally {
      busySignup = false;
    }
  }

  async function auth(enroll: boolean) {
    if (!me) return;
    if (!password) {
      lockMsg = enroll ? "Pick a password of at least 8 characters." : "Enter your password to unlock.";
      return;
    }
    busyLock = true;
    lockMsg = enroll ? "Locking wallet…" : "Signing in…";
    try {
      const r = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: me.id, password, ...(enroll ? { enroll: true } : {}) }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok && j.token) {
        session = j.token;
        try {
          localStorage.setItem("physi_session", j.token);
        } catch {}
        password = "";
        lockMsg = enroll ? "Wallet locked — session opened." : "Signed in — wallet unlocked.";
        loadProfile(me.id, j.token);
      } else {
        const code = j.code || "";
        if (code === "NOT_ENROLLED") lockMsg = "No password yet — use Lock to set one.";
        else lockMsg = String(j.message || "Sign-in failed.");
      }
    } catch {
      lockMsg = "Network error — try again.";
    } finally {
      busyLock = false;
    }
  }

  async function send() {
    if (!me) return;
    if (!session) {
      sendMsg = "Locked — unlock your wallet above first.";
      return;
    }
    if (!to.trim() || !amount.trim()) {
      sendMsg = "Add a recipient handle and an amount.";
      return;
    }
    busySend = true;
    sendMsg = "Sending…";
    try {
      const rc = await fetch(`/api/profile?nickname=${encodeURIComponent(to.trim().replace(/^@/, ""))}`);
      const rj = await rc.json().catch(() => ({}));
      if (!rc.ok || !rj.ok || !rj.user?.id) {
        sendMsg = "Recipient not found — check the handle.";
        return;
      }
      const r = await fetch("/api/wallet/send", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${session}` },
        body: JSON.stringify({ from_user_id: me.id, to_user_id: rj.user.id, amount: amount.trim() }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        sendMsg = `Sent — to @${rj.user.nickname}`;
        to = "";
        amount = "";
        loadProfile(me.id, session);
      } else {
        sendMsg = String(j.message || "Send failed.");
      }
    } catch {
      sendMsg = "Network error — try again.";
    } finally {
      busySend = false;
    }
  }

  function signOut() {
    try {
      localStorage.removeItem("physi_profile");
      localStorage.removeItem("physi_session");
    } catch {}
    me = null;
    session = "";
    invites = null;
    faucet = null;
    history = [];
    accountMsg = "";
    lockMsg = "";
    sendMsg = "";
  }

  function copyInvite() {
    if (!inviteLink) return;
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(inviteLink)
        .then(() => {
          copied = true;
          if (copyTimer) clearTimeout(copyTimer);
          copyTimer = setTimeout(() => (copied = false), 1800);
        })
        .catch(() => {});
    }
  }
</script>

<svelte:head>
  <title>Profile — PHYSI</title>
</svelte:head>

{#if !hydrated}
  <div class="tally-stage tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
    <p class="kicker stage-kicker">YOUR WALLET / PROFILE</p>
    <h1 class="mt-1.5 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[64px]">PROFILE.</h1>
    <p class="mt-4 font-mono text-[10px] text-paper2/65">Reading your wallet…</p>
  </div>
{:else if !me}
  <div class="tally-stage tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
    <div>
      <p class="kicker stage-kicker">YOUR WALLET / PROFILE</p>
      <h1 class="mt-1.5 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[64px]">PROFILE.</h1>
      <p class="mt-2 text-sm leading-relaxed text-paper2/78">A coin is a sealed round you keep.</p>
    </div>
    <div class="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,520px)_minmax(0,400px)] lg:items-start">
      <div class="tally-card tally-rise p-5">
        <div class="flex items-start gap-4">
          <div class="tally-coin tally-coin-empty !h-20 !w-20 !border-2" aria-hidden="true">
            <span class="font-mono text-[9px] font-semibold text-muted">$PHY</span>
          </div>
          <div>
            <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">PROFILE / NO WALLET</p>
            <h2 class="mt-2 font-display text-[28px] font-bold leading-[0.95] text-ink">NO HANDLE YET.</h2>
            <p class="mt-2 text-[13px] leading-relaxed text-muted">Create a handle to hold $PHY.</p>
          </div>
        </div>

        <hr class="tally-rule my-4" />

        <div class="space-y-3">
          <label class="block">
            <span class="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Handle</span>
            <input
              value={nickname}
              oninput={(e) => (nickname = e.currentTarget.value.toLowerCase().replace(/\s/g, ""))}
              placeholder="alex_02"
              autocapitalize="none"
              autocomplete="username"
              class="mt-1"
            />
          </label>
          <p class="font-mono text-[9px] leading-relaxed text-muted">lowercase · include _ and a digit · no real name needed</p>
          <label class="block">
            <span class="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Display name (optional)</span>
            <input bind:value={fullName} placeholder="What coursemates see" class="mt-1" />
          </label>
          <div class="grid grid-cols-2 gap-3">
            <label class="block">
              <span class="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Programme</span>
              <select bind:value={programme} class="mt-1">
                {#each PROGRAMMES as p (p)}
                  <option value={p}>{p}</option>
                {/each}
              </select>
            </label>
            <label class="block">
              <span class="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Level</span>
              <select bind:value={level} class="mt-1">
                {#each LEVELS as l (l)}
                  <option value={l}>{l}</option>
                {/each}
              </select>
            </label>
          </div>
          <button onclick={createHandle} disabled={busySignup} class="tally-btn w-full">
            {busySignup ? "CREATING…" : "CREATE HANDLE"}
          </button>
          {#if accountMsg}
            <p role="status" class="border border-border bg-paper px-3 py-2 font-mono text-[10px] leading-relaxed text-ink">
              {accountMsg}
            </p>
          {/if}
          <p class="text-center font-mono text-[9px] text-muted">
            Or use the full sign-up on <a href="/join" class="tally-link">/join</a>.
          </p>
        </div>
      </div>
    </div>
  </div>
{:else}
  <div class="tally-stage tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="kicker stage-kicker">YOUR WALLET / PROFILE</p>
        <h1 class="mt-1.5 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[64px]">PROFILE.</h1>
        <p class="mt-2 max-w-[600px] text-sm leading-relaxed text-paper2/78">A coin is a sealed round you keep.</p>
      </div>
      <p class="font-mono text-[10px] tracking-[0.08em] text-paper2/65">CAP 10,000 $PHY</p>
    </div>

    <div class="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_430px] lg:items-start">
      <div class="flex min-w-0 flex-col gap-4">
        <div class="tally-card tally-rise p-4 sm:p-5">
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-display text-[30px] font-bold leading-none text-ink">@{me.nickname}</h2>
            <span class={`tally-tag ${session ? "tally-tag-sage" : "tally-tag-oxide"}`}>
              {session ? "WALLET UNLOCKED" : "WALLET LOCKED"}
            </span>
          </div>
          <p class="mt-1.5 font-mono text-[9px] text-muted">
            {me.programme} · {me.level} · {session ? "session open" : "session closed"}
          </p>

          <div class="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <div class="tally-float depth-coin" aria-hidden="true">
              <div class="tally-coin3d">
                {#each [-13, -8, -3, 2, 7, 12] as z (z)}
                  <span class="tally-coin-layer" style={`transform: translateZ(${z}px)`}></span>
                {/each}
                <div class="tally-coin-face tally-coin-front">
                  <Seal size={44} glow={false} label="Sealed ion — coin face" />
                  <p class="mt-1 font-display text-[22px] font-extrabold leading-[0.86]">PHY</p>
                  <p class="font-mono text-[6px] tracking-[0.1em]">KEPT, NOT SPENT</p>
                </div>
                <div class="tally-coin-face tally-coin-back">
                  <Seal size={40} glow={false} label="Sealed ion — coin back" />
                  <p class="mt-1 font-display text-[18px] font-extrabold leading-none text-primary">TRUE</p>
                  <p class="font-mono text-[6px] tracking-[0.14em]">BY VOTE</p>
                </div>
              </div>
            </div>
            <div class="min-w-0 flex-1">
              <p class="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">WALLET BALANCE</p>
              <p class="mt-1 break-words font-display text-[44px] font-bold leading-[0.9] tracking-[-0.02em] text-ink sm:text-[60px]">
                {balanceText}
              </p>
              <div class="mt-2 h-2.5 border border-ink bg-paper2 p-[1px]">
                <div class="h-full bg-gold" style={`width: ${capPct}%`}></div>
              </div>
              <div class="cap-object mt-2">
                <span class="font-display text-[26px] font-extrabold leading-none text-sage-ink">10,000</span>
                <span class="font-mono text-[8px] uppercase leading-relaxed tracking-[0.12em] text-muted">
                  CAP · $PHY<br />no balance above
                </span>
              </div>
            </div>
          </div>

          <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <p class="font-mono text-[9px] text-muted">{session ? "Signed in." : "Lock sets the password once, forever."}</p>
            <button onclick={signOut} class="font-mono text-[10px] uppercase tracking-[0.08em] text-primary underline">SIGN OUT</button>
          </div>
        </div>

        <div class="tally-card-flat p-4">
          <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">SEND $PHY</p>
          <div class="mt-2 grid grid-cols-[minmax(0,1fr)_76px_auto] gap-2">
            <input bind:value={to} placeholder="to @handle" aria-label="Recipient handle" />
            <input bind:value={amount} placeholder="0.00" inputmode="decimal" aria-label="Amount" />
            <button onclick={send} disabled={busySend} class="tally-btn !px-4">{busySend ? "…" : "SEND"}</button>
          </div>
          {#if sendMsg}
            <p role="status" class="mt-2 border border-border bg-paper px-2.5 py-1.5 font-mono text-[10px] text-ink">{sendMsg}</p>
          {/if}
          <div class="burn-object mt-3">
            <span class="font-display text-[32px] font-extrabold leading-none text-gold">2%</span>
            <span class="font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-muted">
              BURN · MIN 0.01<br />NO CASH-OUT
            </span>
          </div>
          {#if history.length > 0}
            <div class="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
              {#each history as t (t.id)}
                <span class="move-chip">
                  {t.from_user === me.id ? "sent " : "got "}{String(t.amount)} · {shortTime(t.created_at)}
                </span>
              {/each}
            </div>
          {/if}
        </div>

        <div class="tally-card-flat p-4">
          <div class="flex items-center justify-between gap-2">
            <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">FAUCET · 1 $PHY/WEEK</p>
            <span class={`tally-tag ${faucet?.eligible && !faucet.drippedThisWeek ? "tally-tag-sage" : ""}`}>
              {faucet ? (faucet.drippedThisWeek ? "DRIPPED" : faucet.eligible ? "ELIGIBLE" : "WAITING") : "…"}
            </span>
          </div>
          <p class="mt-2 text-[12px] leading-relaxed text-muted">
            Vote on 3 timetable slips + wait 24h from handle creation. One drip per ISO week.
          </p>
          <p class="mt-2 font-mono text-[9px] leading-relaxed text-ink">{faucetText}</p>
        </div>
      </div>

      <aside class="flex flex-col gap-4">
        <div class="tally-card-flat p-4">
          <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">WALLET LOCK</p>
          <input
            type="password"
            bind:value={password}
            placeholder="password (8+ chars)"
            class="mt-2"
            autocomplete="current-password"
          />
          <div class="mt-2 flex flex-wrap gap-2">
            <button onclick={() => auth(false)} disabled={busyLock} class="tally-btn min-h-[40px] px-4">
              {busyLock ? "…" : "UNLOCK"}
            </button>
            <button onclick={() => auth(true)} disabled={busyLock} class="tally-btn tally-btn-secondary min-h-[40px] px-4">
              LOCK
            </button>
          </div>
          <p class="mt-2 text-[11px] leading-snug text-muted">Lock sets the password once, forever. Unlock opens the session.</p>
          {#if lockMsg}
            <p role="status" class="mt-2 border border-border bg-paper px-2.5 py-1.5 font-mono text-[10px] leading-relaxed text-ink">
              {lockMsg}
            </p>
          {/if}
        </div>

        <div class="tally-card-flat p-4">
          <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">INVITE / 0.5 $PHY FIRST WIN</p>
          <p class="mt-2 text-[12px] leading-relaxed text-ink">
            Send your link. When they win their first round and the reward is actually paid, 0.5 $PHY is credited to you.
          </p>
          <div class="mt-2 flex gap-2">
            <p class="min-w-0 flex-1 truncate border border-border bg-paper px-2.5 py-2 font-mono text-[9px] leading-5 text-muted">
              {inviteLink || "…"}
            </p>
            <button onclick={copyInvite} class="tally-btn min-h-[40px] px-3">{copied ? "COPIED" : "COPY"}</button>
          </div>
          <div class="mt-3 grid grid-cols-3 gap-2">
            <div class="border border-border bg-paper px-2 py-2.5 text-center">
              <p class="font-display text-[20px] font-bold leading-none text-ink">{invites ? invites.invite_count : "—"}</p>
              <p class="mt-1 font-mono text-[7px] uppercase tracking-[0.08em] text-muted">Invited</p>
            </div>
            <div class="border border-border bg-paper px-2 py-2.5 text-center">
              <p class="font-display text-[20px] font-bold leading-none text-ink">{invites ? invites.rewarded_count : "—"}</p>
              <p class="mt-1 font-mono text-[7px] uppercase tracking-[0.08em] text-muted">Rewarded</p>
            </div>
            <div class="border border-border bg-paper px-2 py-2.5 text-center">
              <p class="font-display text-[20px] font-bold leading-none text-sage-ink">
                +{invites ? Number(invites.earned || 0).toFixed(2) : "0.00"}
              </p>
              <p class="mt-1 font-mono text-[7px] uppercase tracking-[0.08em] text-muted">$PHY earned</p>
            </div>
          </div>
          {#if invites && invites.invites.length > 0}
            <div class="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
              {#each invites.invites as inv (inv.id)}
                <span class="invite-chip">
                  <span class="font-semibold text-ink">@{inv.nickname}</span>
                  <span class={inv.rewarded ? "text-sage-ink" : "text-muted"}>
                    {inv.rewarded ? "+0.5 paid" : "pending"}
                  </span>
                </span>
              {/each}
            </div>
          {:else}
            <p class="mt-3 font-mono text-[9px] leading-relaxed text-muted">
              No invites yet — copy the link and bring the cohort.
            </p>
          {/if}
        </div>

        <div class="tally-card-cobalt p-4">
          <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-ink">NO CASH-OUT</p>
          <p class="mt-2 text-[12px] leading-relaxed text-ink">
            Transfers are wallet-to-wallet only. 2% burn, minimum 0.01. Recipient is capped at 10,000 $PHY.
          </p>
        </div>

        {#if accountMsg}
          <p role="status" class="border border-border bg-paper px-3 py-2 font-mono text-[10px] leading-relaxed text-ink">
            {accountMsg}
          </p>
        {/if}
      </aside>
    </div>
  </div>
{/if}
