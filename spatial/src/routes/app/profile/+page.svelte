<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "$lib/components/Icon.svelte";
  import {
    api,
    createSession,
    getFaucet,
    getProfileById,
    getProfileByNickname,
    getWalletHistory,
    sendCoins,
  } from "$lib/api";
  import { profile, saveProfile, saveToken, signOutLocal, token } from "$lib/session";
  import { explainCode } from "$lib/format";

  let user: any = null;
  let invites: any = null;
  let rank = 0;
  let wallets = 0;
  let faucet: any = null;
  let transfers: any[] = [];
  let loading = true;

  let password = "";
  let authBusy = false;
  let authMsg = "";
  let authKind: "good" | "error" | "" = "";

  let lookupHandle = "";
  let lookupBusy = false;

  let sendTo = "";
  let sendAmount = "";
  let sendBusy = false;
  let sendMsg = "";
  let sendKind: "good" | "error" | "" = "";

  let inviteMsg = "";
  let refreshTimer: ReturnType<typeof setInterval> | undefined;

  $: inviteLink = user ? `${typeof window !== "undefined" ? window.location.origin : ""}/join?ref=${user.id}` : "";
  $: emailNickname = user?.nickname ? `@${user.nickname}` : $profile?.nickname ? `@${$profile.nickname}` : "";

  async function loadExtras() {
    if (!user?.id || !$token) {
      faucet = null;
      transfers = [];
      return;
    }
    const [f, h] = await Promise.all([
      getFaucet(user.id).catch(() => null),
      getWalletHistory(user.id, $token).catch(() => null),
    ]);
    faucet = f;
    transfers = h?.transfers || [];
  }

  async function loadProfile(showLoading = false) {
    if (showLoading) loading = true;
    let p = $profile;
    // Token with no local profile cache: recover the wallet from the session.
    if (!p && $token) {
      try {
        const s = await api<any>("/api/auth/session", { headers: { authorization: `Bearer ${$token}` } });
        if (s?.user_id) {
          const res = await getProfileById(s.user_id);
          p = res.user;
          saveProfile(res.user);
        }
      } catch {
        signOutLocal();
      }
    }
    if (!p?.id) {
      user = null;
      loading = false;
      return;
    }
    try {
      const res = await getProfileById(p.id);
      user = res.user;
      invites = res.invites;
      rank = res.rank;
      wallets = res.wallets;
      saveProfile({ ...p, ...res.user });
      await loadExtras();
    } catch (e: any) {
      if (e?.status === 404) {
        signOutLocal();
        user = null;
      }
    } finally {
      loading = false;
    }
  }

  async function lookup() {
    lookupMsg = "";
    if (!lookupHandle.trim()) return;
    lookupBusy = true;
    try {
      const res = await getProfileByNickname(lookupHandle.trim().toLowerCase());
      saveProfile(res.user);
      user = res.user;
      invites = res.invites;
      rank = res.rank;
      wallets = res.wallets;
      lookupMsg = `Found @${res.user.nickname}. Set a password to unlock it on this device.`;
      lookupKind = "good";
      if ($token) await loadExtras();
    } catch (e: any) {
      lookupMsg = e?.status === 404 ? "No wallet with that handle." : e?.message || "Lookup failed.";
      lookupKind = "error";
    } finally {
      lookupBusy = false;
    }
  }
  let lookupMsg = "";
  let lookupKind: "good" | "error" | "" = "";

  async function authenticate(enrollMode: boolean) {
    authMsg = "";
    authKind = "";
    if (!$profile?.id) {
      authMsg = "Find or create a wallet first.";
      authKind = "error";
      return;
    }
    if (!password || password.length < 8) {
      authMsg = "Password must be at least 8 characters.";
      authKind = "error";
      return;
    }
    authBusy = true;
    try {
      const res = await createSession({ user_id: $profile.id, password, enroll: enrollMode });
      saveToken(res.token);
      password = "";
      authMsg = enrollMode ? "Password set. Wallet unlocked." : "Wallet unlocked.";
      authKind = "good";
      await loadProfile();
    } catch (e: any) {
      authMsg = explainCode(e?.code || "", e?.status || 0, e?.message || "Could not unlock.");
      if (e?.code === "LOCKED") authMsg = "Password already set — unlock with it below.";
      if (e?.code === "NOT_ENROLLED") authMsg = "No password yet — set one below.";
      authKind = "error";
    } finally {
      authBusy = false;
    }
  }

  async function signOut() {
    const t = $token;
    if (t) {
      try {
        await api("/api/auth/logout", {
          method: "POST",
          headers: { authorization: `Bearer ${t}` },
          body: JSON.stringify({}),
        });
      } catch {}
    }
    signOutLocal();
    // Keep the local profile cache off after sign out: a fresh login finds it by handle.
    user = null;
    invites = null;
    faucet = null;
    transfers = [];
    authMsg = "Signed out. This device is clear.";
    authKind = "good";
    lookupHandle = "";
    sendMsg = "";
  }

  async function send() {
    sendMsg = "";
    sendKind = "";
    if (!user?.id || !$token) {
      sendMsg = "Unlock your wallet first.";
      sendKind = "error";
      return;
    }
    const amount = Number(sendAmount);
    if (!sendTo.trim() || !(amount > 0)) {
      sendMsg = "Recipient handle and an amount above 0 are required.";
      sendKind = "error";
      return;
    }
    sendBusy = true;
    try {
      const recipient = await getProfileByNickname(sendTo.trim().toLowerCase());
      if (recipient?.user?.id === user.id) {
        sendMsg = "Cannot send to yourself.";
        sendKind = "error";
        return;
      }
      const res = await sendCoins({ from_user_id: user.id, to_user_id: recipient.user.id, amount }, $token);
      sendMsg = `Sent ${res.gross} $PHY · ${res.fee} burned · ${res.transfer?.amount ?? ""} arrived.`;
      sendKind = "good";
      sendAmount = "";
      await loadProfile();
    } catch (e: any) {
      sendMsg = e?.status === 404 ? "No wallet with that handle." : explainCode(e?.code || "", e?.status || 0, e?.message || "Transfer failed.");
      sendKind = "error";
    } finally {
      sendBusy = false;
    }
  }

  async function copyInvite() {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      inviteMsg = "Invite link copied.";
    } catch {
      inviteMsg = "Select and copy the link.";
    }
  }

  onMount(() => {
    void loadProfile(true);
    refreshTimer = setInterval(() => {
      if ($token && !authBusy && !sendBusy) void loadExtras();
    }, 20000);
    return () => {
      if (refreshTimer) clearInterval(refreshTimer);
    };
  });
</script>

<div class="page page--mid">
  <div class="page-head">
    <div>
      <div class="eyebrow"><span class="pulse-dot" class:pulse-dot--quiet={!$token}></span> {user ? emailNickname : "wallet"}</div>
      <h1 class="page-title">{user ? "Your wallet." : "Find your<br /><em>wallet.</em>"}</h1>
    </div>
    {#if user}
      <div class="head-stats">
        <div class="head-stat"><small>rank</small><b>#{rank || "—"}</b></div>
        <div class="head-stat"><small>wallets</small><b>{wallets || "—"}</b></div>
        <div class="head-stat"><small>level</small><b>{user.level || "—"}</b></div>
      </div>
    {/if}
  </div>

  {#if !user}
    <div class="panel edge create-wrap" style="max-width: 520px;">
      <div class="panel-head">
        <span>open a wallet</span>
        <span class="tag">one-time</span>
      </div>
      <div class="panel-body stack sm">
        <div>
          <label class="field-label" for="handle">handle</label>
          <div class="link-row">
            <input id="handle" class="input" bind:value={lookupHandle} placeholder="alex_02" autocomplete="username" />
            <button class="btn small" on:click={lookup} disabled={lookupBusy}>Find</button>
          </div>
        </div>
        {#if lookupMsg}<div class="notice" class:good={lookupKind === "good"} class:error={lookupKind === "error"}>{lookupMsg}</div>{/if}
        <div class="hairline"></div>
        <a class="btn" href="/join"><Icon name="plus" size={14} /> Create a new wallet</a>
        <div class="tiny faint">new here · pick a handle, set a password, get a wallet</div>
      </div>
    </div>
  {:else}
    <div class="panel edge balance-panel">
      <div class="balance-grid">
        <div>
          <div class="eyebrow">$PHY balance</div>
          <div class="balance-value">{user.mining_balance ?? "0"}<span>$PHY</span></div>
          <div class="mono tiny faint" style="margin-top: 12px;">{user.programme || "—"} · {user.level || "—"} · authority {user.authority_final ?? "1"}</div>
        </div>
        <div class="faucet-side">
          {#if faucet}
            <div class="chip" class:cyan={faucet.eligible} class:violet={!faucet.eligible}>
              {faucet.eligible ? (faucet.drippedThisWeek ? "dripped this week" : "faucet ready") : `${faucet.votes}/${faucet.votesNeeded} votes`}
            </div>
            <div class="tiny faint" style="text-align: right;">
              {faucet.drippedThisWeek ? "next week" : faucet.eligible ? "1 $PHY available" : `${faucet.hoursLeft}h to age`}
            </div>
          {:else if $token}
            <div class="chip"><span class="pulse-dot pulse-dot--quiet"></span> checking faucet</div>
          {:else}
            <div class="chip violet"><Icon name="lock" size={12} /> wallet locked</div>
            <div class="tiny faint">unlock below to send & claim</div>
          {/if}
        </div>
      </div>
    </div>

    <div class="profile-forms">
      <section class="panel edge panel">
        <div class="panel-head">
          <span>session</span>
          <span class="tag">{ $token ? "live" : "locked" }</span>
        </div>
        <div class="panel-body">
          {#if $token}
            <div class="notice good"><Icon name="check" size={13} /> Wallet unlocked on this device.</div>
            <div class="tiny faint">@{user.nickname} · {user.full_name || "student"}</div>
            <button class="btn ghost wide" on:click={signOut}><Icon name="logout" size={14} /> Sign out</button>
          {:else}
            <div class="tiny faint">One password. Stored hashed. One-time set.</div>
            <div>
              <label class="field-label" for="password">password</label>
              <input id="password" class="input" type="password" bind:value={password} placeholder="8+ characters" autocomplete="current-password" on:keydown={(e) => e.key === "Enter" && authenticate(false)} />
            </div>
            <div class="field-row">
              <button class="btn" on:click={() => authenticate(false)} disabled={authBusy}>Unlock</button>
              <button class="btn ghost" on:click={() => authenticate(true)} disabled={authBusy}>Set password</button>
            </div>
            {#if authMsg}<div class="notice" class:good={authKind === "good"} class:error={authKind === "error"}>{authMsg}</div>{/if}
          {/if}
        </div>
      </section>

      <section class="panel edge--violet panel">
        <div class="panel-head">
          <span>send $PHY</span>
          <span class="tag violet">2% burn · cap 10,000</span>
        </div>
        <div class="panel-body">
          {#if !$token}
            <div class="notice"><Icon name="lock" size={13} /> Unlock your wallet to send.</div>
          {:else}
            <div>
              <label class="field-label" for="sendto">recipient handle</label>
              <input id="sendto" class="input" bind:value={sendTo} placeholder="sam_07" autocomplete="off" />
            </div>
            <div>
              <label class="field-label" for="amount">amount</label>
              <input id="amount" class="input" type="number" min="0.02" step="0.01" bind:value={sendAmount} placeholder="0.00" />
            </div>
            <button class="btn violet wide" on:click={send} disabled={sendBusy}>
              {#if sendBusy}sending…{:else}<Icon name="send" size={14} /> Send{/if}
            </button>
            {#if sendMsg}<div class="notice" class:good={sendKind === "good"} class:error={sendKind === "error"}>{sendMsg}</div>{/if}
          {/if}
        </div>
      </section>
    </div>

    {#if $token && transfers.length > 0}
      <section class="panel" style="margin-top: 18px;">
        <div class="panel-head">
          <span>transfers</span>
          <span class="tag">{transfers.length}</span>
        </div>
        <div class="panel-body">
          {#each transfers.slice(0, 8) as t}
            <div class="receipt-row">
              <span class="faint">{t.from_user === user.id ? "out" : "in"}</span>
              <span class="dim mono tiny" style="overflow: hidden; text-overflow: ellipsis;">{t.memo || (t.from_user === user.id ? "sent" : "received")}</span>
              <b>{t.from_user === user.id ? "−" : "+"}{t.amount} $PHY</b>
            </div>
          {/each}
        </div>
      </section>
    {/if}

    <section class="panel" style="margin-top: 18px;">
      <div class="panel-head">
        <span>invite</span>
        <span class="tag">0.5 $PHY per first win</span>
      </div>
      <div class="panel-body stack sm">
        <div class="invite-layout">
          <div class="link-row">
            <input class="input" readonly value={inviteLink} aria-label="Invite link" />
            <button class="btn small ghost" on:click={copyInvite}>Copy</button>
          </div>
          <div class="invite-stats">
            <div><small>invited</small><b>{invites?.invite_count ?? 0}</b></div>
            <div><small>rewarded</small><b>{invites?.rewarded_count ?? 0}</b></div>
            <div><small>earned</small><b class="accent">{invites?.earned ?? "0.00"}</b></div>
          </div>
        </div>
        {#if inviteMsg}<div class="tiny accent">{inviteMsg}</div>{/if}
        {#if invites?.invites?.length}
          <div class="hairline"></div>
          {#each invites.invites.slice(0, 5) as inv}
            <div class="receipt-row">
              <span class="faint">{inv.created_at}</span>
              <span class="mono">@{inv.nickname}</span>
              <b style={inv.rewarded ? "" : "color: var(--faint);"}>{inv.rewarded ? "+0.50" : "pending"}</b>
            </div>
          {/each}
        {/if}
      </div>
    </section>
  {/if}

  <div class="door-links">
    <a class="door-link" href="/app/roadmap"><b>Road</b><span>vote on halls</span></a>
    <a class="door-link" href="/app/board"><b>Board</b><span>post a change</span></a>
    <a class="door-link" href="/app/mining"><b>Mine</b><span>next block</span></a>
    <a class="door-link" href="/app/rounds"><b>Rounds</b><span>verify chain</span></a>
  </div>
</div>
