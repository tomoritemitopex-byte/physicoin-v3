<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";

  export let event: {
    id: string;
    title: string;
    venue: string;
    event_date: string;
    event_time: string;
    severity?: string | null;
    required_points?: string | number;
  };
  export let tally: { yes: number; no: number; required: number; status: string };
  export let roundNumber: number | null = null;

  let busy: "YES" | "NO" | null = null;
  let msg: string | null = null;
  let confirmed = false;
  let live: { yes: number; no: number; required: number; status: string } | null = null;
  let drop: { v: "YES" | "NO"; weight: number; id: number } | null = null;
  let dropTimer: ReturnType<typeof setTimeout> | null = null;

  $: cur = live ?? tally;
  $: required = Math.max(1, Number(cur.required) || 8);
  $: yes = Number(cur.yes) || 0;
  $: no = Number(cur.no) || 0;
  $: pct = Math.min(100, Math.round((yes / required) * 100));
  $: done = cur.status === "verified" || yes >= required;

  function explain(j: any, status: number): string {
    const code = String(j?.code || "");
    if (code === "NO_TOKEN" || status === 401) return "Unlock your wallet on Profile, then come back.";
    if (code === "NOT_YOURS" || status === 403) return "This session can't vote as that wallet.";
    if (code === "SELF_VOUCH") return "That's your own post — let a classmate confirm it.";
    if (code === "UNKNOWN_EVENT") return "That change just closed. Pull to refresh.";
    return String(j?.message || "Vote didn't go through — tap again.");
  }

  function clock(t: string | null | undefined): string {
    const s = String(t || "").slice(0, 5);
    if (!/^\d\d:\d\d$/.test(s)) return "";
    const h = Number(s.slice(0, 2));
    const m = s.slice(3);
    return `${h % 12 === 0 ? 12 : h % 12}:${m}${h < 12 ? "am" : "pm"}`;
  }

  async function vote(v: "YES" | "NO") {
    busy = v;
    msg = null;
    try {
      let profile: any = null;
      try {
        profile = JSON.parse(localStorage.getItem("physi_profile") || "null");
      } catch {}
      const token = localStorage.getItem("physi_session");
      if (!profile?.id) {
        msg = "Create your handle first — then your vote counts.";
        return;
      }
      if (!token) {
        msg = "Unlock your wallet on Profile, then come back.";
        return;
      }
      const r = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ verifier_id: profile.id, event_id: event.id, vote: v }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok !== false) {
        const newYes = Number(j.yes ?? yes);
        const newNo = Number(j.no ?? no);
        const newReq = Math.max(1, Number(j.required ?? required));
        const gained = Math.max(0, v === "YES" ? newYes - yes : newNo - no);
        live = { yes: newYes, no: newNo, required: newReq, status: j.promoted ? "verified" : String(j.status ?? cur.status) };
        if (dropTimer) clearTimeout(dropTimer);
        drop = { v, weight: gained, id: Date.now() };
        dropTimer = setTimeout(() => (drop = null), 1500);
        if (j.promoted) {
          confirmed = true;
          setTimeout(() => invalidateAll(), 3500);
        } else {
          msg = v === "YES" ? "Counted — weight recorded." : "Counted.";
          invalidateAll();
        }
      } else {
        msg = explain(j, r.status);
      }
    } catch {
      msg = "Network hiccup — tap again.";
    } finally {
      busy = null;
    }
  }
</script>

{#if confirmed}
  <div class="tally-card tally-rise mt-6 p-6 text-center">
    <div class="mx-auto grid h-20 w-20 place-items-center rounded-full border-2 border-white/50 bg-sage text-[#031018] shadow-[0_0_36px_rgba(103,245,198,.45)]">
      <span class="font-display text-3xl font-extrabold">✓</span>
    </div>
    <p class="mt-4 font-mono text-[9px] uppercase tracking-[0.16em] text-sage-ink">QUORUM REACHED</p>
    <h2 class="mt-1 font-display text-3xl font-bold text-ink">CONFIRMED.</h2>
    <p class="mx-auto mt-2 max-w-[36ch] text-sm leading-relaxed text-muted">
      <span class="font-semibold text-ink">{event.title}</span> has enough real weight. It now waits for a mine to seal it into a
      block.
    </p>
    <button onclick={() => goto("/app/mining")} class="tally-btn mt-5 w-full">MINE THE SEAL →</button>
  </div>
{:else}
  <div class="tally-card tally-rise mt-6 p-4 sm:p-6">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class={`tally-tag ${done ? "tally-tag-sage" : "tally-tag-oxide"}`}>
        {done ? "CONFIRMED" : "PENDING NOTICE"}
      </span>
      {#if roundNumber != null}
        <span class="font-mono text-[9px] tracking-[0.06em] text-muted">ROUND {roundNumber} · LIVE</span>
      {/if}
    </div>

    <h2 class="mt-3 break-words font-display text-[26px] font-bold leading-[1.02] text-ink sm:text-[36px]">{event.title}</h2>
    <p class="mt-2 font-mono text-[10px] leading-relaxed text-muted">
      {event.venue}{clock(event.event_time) ? ` · ${clock(event.event_time)}` : ""}
    </p>

    <hr class="tally-rule my-4" />

    <p class="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">WEIGHTED QUORUM</p>
    <div class="mt-2 flex flex-wrap items-end gap-x-6 gap-y-3">
      <div>
        <p class="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">YES WEIGHT</p>
        <p class="mt-1 font-display text-[48px] font-bold leading-[0.9] text-accent sm:text-[56px]">{yes}</p>
        <p class="font-mono text-[9px] text-muted">quorum {required}</p>
      </div>
      <div class="min-w-[150px] flex-1">
        <div class="flex items-center justify-between gap-2 font-mono text-[9px] text-muted">
          <span>{pct}% of quorum</span>
          <span>{Math.max(0, required - yes)} more weight needed</span>
        </div>
        <div class="vote-ledger-track mt-2 h-3 border border-ink bg-paper2 p-[2px]">
          {#if drop}
            {#key drop.id}
              <div class={`vote-weight ${drop.v === "NO" ? "is-no" : ""}`} aria-hidden="true">
                <span>{drop.weight > 0 ? `+${drop.weight}` : drop.v}</span>
                <span>{drop.v} weight</span>
              </div>
            {/key}
          {/if}
          <div class="vote-bar-glow h-full transition-all duration-500" style={`width: ${pct}%`}></div>
        </div>
      </div>
      <div class="text-right">
        <p class="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">NO WEIGHT</p>
        <p class="mt-1 font-display text-[38px] font-bold leading-[0.9] text-primary sm:text-[44px]">{no}</p>
      </div>
    </div>

    {#if !done}
      <div class="mt-5 flex flex-col gap-2 sm:flex-row">
        <button onclick={() => vote("YES")} disabled={busy !== null} class="tally-btn w-full sm:w-auto sm:flex-1">
          {busy === "YES" ? "COUNTING…" : "VOTE YES · ADD MY WEIGHT"}
        </button>
        <button
          onclick={() => vote("NO")}
          disabled={busy !== null}
          class="tally-btn tally-btn-secondary w-full sm:w-[120px]"
        >
          {busy === "NO" ? "…" : "NO"}
        </button>
      </div>
    {:else}
      <p class="mt-4 font-mono text-[10px] uppercase tracking-[0.08em] text-sage-ink">Change confirmed. Awaiting block seal.</p>
    {/if}

    {#if msg}
      <p role="status" aria-live="polite" class="mt-3 border border-ink bg-paper px-3 py-2 font-mono text-[10px] leading-relaxed text-ink">
        {msg}
      </p>
    {/if}

    <p class="mt-3 font-mono text-[9px] leading-relaxed text-muted">Voting confirms. Mining only seals what is already confirmed.</p>
  </div>
{/if}
