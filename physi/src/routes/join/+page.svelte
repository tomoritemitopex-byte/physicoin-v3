<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/stores";

  const PROGRAMMES = [
    "PHYS", "CHEM", "BIOCHEM", "MICRO", "ANAT", "PHYSIO", "NURS", "MED", "PHARM", "LAW", "ECON", "ACCT", "COMP", "OTHER",
  ];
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

  let ref = "";
  let inviter: string | null = null;
  let inviterId: string | null = null;
  let nickname = "";
  let password = "";
  let programme = "PHYS";
  let level = "100L";
  let msg = "";
  let busy = false;
  let done = false;

  onMount(() => {
    ref = $page.url.searchParams.get("ref") || "";
  });

  $: if (ref) {
    inviterId = ref;
    fetch(`/api/profile?id=${encodeURIComponent(ref)}`)
      .then((r) => r.json())
      .then((j) => {
        inviter = j.ok ? j.user.nickname : null;
      })
      .catch(() => {});
  }

  $: handleIssue = nickname ? handleProblem(nickname) : null;
  $: passwordIssue = password.length === 0 ? null : password.length < 8 ? "At least 8 characters." : null;
  $: ready = !handleIssue && nickname.length > 0 && password.length >= 8;

  async function start() {
    const hErr = handleProblem(nickname);
    if (hErr) {
      msg = hErr;
      return;
    }
    if (password.length < 8) {
      msg = "Pick a password of at least 8 characters.";
      return;
    }
    busy = true;
    msg = "Creating your handle…";
    try {
      const c = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          full_name: nickname,
          nickname,
          programme,
          level,
          invited_by: ref || null,
        }),
      }).then((r) => r.json());
      if (!c.ok) {
        msg = c.message || "Handle failed — try another.";
        return;
      }
      localStorage.setItem("physi_profile", JSON.stringify(c.user));
      const sess = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: c.user.id, password, enroll: true }),
      }).then((r) => r.json());
      if (!sess.ok || !sess.token) {
        msg = sess.message || "Handle created — unlock the wallet on Profile.";
        return;
      }
      localStorage.setItem("physi_session", sess.token);
      msg = `Welcome, @${c.user.nickname}. You are in — vote on what moved.`;
      done = true;
    } catch {
      msg = "Network error — check your data and tap again.";
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head>
  <title>Join — PHYSI</title>
</svelte:head>

<main class="tally-stage tally-scene mx-auto min-h-screen max-w-md px-5 py-10 pb-24">
  <a href="/" class="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-paper2/65 hover:text-ink">
    ← PHYSI / THE TALLY HOUSE
  </a>
  <div class="mt-6 text-center">
    <p class="kicker stage-kicker">OPEN DOOR</p>
    <h1 class="mt-2 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink">GET IN.</h1>
    <p class="mt-2 font-mono text-[9px] tracking-[0.06em] text-paper2/65">Free · no email · $PHY is campus credit, not cash</p>
  </div>

  {#if inviterId}
    <div class="tally-card-flat tally-rise mt-5 p-4">
      {#if inviter}
        <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">INVITE CREDIT · 0.5 $PHY</p>
        <p class="mt-2 font-display text-[20px] font-bold leading-none text-ink">Invited by @{inviter}</p>
        <p class="mt-2 text-[12px] leading-relaxed text-muted">
          They earn <span class="font-semibold text-ink">0.5 $PHY</span> when you win your first round and that reward is actually
          paid — no cost to you.
        </p>
      {:else}
        <p class="text-[12px] leading-relaxed text-muted">
          An invite link was used — your inviter gets 0.5 $PHY on your first win, when actually paid.
        </p>
      {/if}
    </div>
  {/if}

  {#if !done}
    <div class="tally-card tally-rise mt-5 space-y-3 p-5">
      <label class="block">
        <span class="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Handle</span>
        <input
          value={nickname}
          oninput={(e) => (nickname = e.currentTarget.value.toLowerCase().replace(/\s/g, ""))}
          placeholder="sam_07"
          autocapitalize="none"
          autocomplete="username"
          class="mt-1"
        />
      </label>
      <p class="font-mono text-[9px] leading-relaxed text-muted">
        {#if handleIssue}
          <span class="text-primary">{handleIssue}</span>
        {:else}
          lowercase · include _ and a digit · no real name needed
        {/if}
      </p>

      <label class="block">
        <span class="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Password</span>
        <input
          bind:value={password}
          placeholder="8+ characters"
          type="password"
          autocomplete="new-password"
          class="mt-1"
        />
      </label>
      {#if passwordIssue}
        <p class="font-mono text-[9px] text-primary">{passwordIssue}</p>
      {/if}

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
      <p class="font-mono text-[9px] leading-relaxed text-muted">
        Your programme and level decide which notices you see. You can change them later.
      </p>

      <button onclick={start} disabled={busy || !ready} class="tally-btn w-full">
        {busy ? "CREATING…" : "CREATE MY HANDLE →"}
      </button>
      {#if msg}
        <p role="status" class="border border-border bg-paper px-3 py-2 text-center font-mono text-[10px] leading-relaxed text-ink">
          {msg}
        </p>
      {/if}
    </div>
  {:else}
    <div class="tally-card tally-rise mt-5 space-y-3 p-5">
      <div class="border border-border bg-paper p-4">
        <p class="font-mono text-[11px] leading-relaxed text-ink">{msg}</p>
      </div>
      {#if inviter}
        <p class="border border-border bg-paper px-4 py-3 font-mono text-[10px] leading-relaxed text-muted">
          First-win invite reward: 0.5 $PHY to @{inviter}, only when your first win is actually paid.
        </p>
      {/if}
      <a href="/app" class="tally-btn w-full">SEE WHAT MOVED →</a>
      <a href="/app/mining" class="tally-btn tally-btn-secondary w-full">GO TO MINE</a>
    </div>
  {/if}
</main>
