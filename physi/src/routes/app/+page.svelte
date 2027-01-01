<script lang="ts">
  import type { PageData } from "./$types";
  import LiveVote from "$lib/components/LiveVote.svelte";
  import HandleCard from "$lib/components/HandleCard.svelte";

  export let data: PageData;

  function todayInLagos(): string {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  }
  function dayOf(iso: string | null | undefined): string {
    if (!iso) return "";
    return String(iso).slice(0, 10);
  }
  function relTime(iso: string | null | undefined): string {
    if (!iso) return "";
    const t = Date.parse(String(iso));
    if (Number.isNaN(t)) return "";
    const mins = Math.round((Date.now() - t) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs} hr${hrs > 1 ? "s" : ""} ago`;
    const days = Math.round(hrs / 24);
    return `${days} day${days > 1 ? "s" : ""} ago`;
  }
  function clock(t: string | null | undefined): string {
    const s = String(t || "").slice(0, 5);
    if (!/^\d\d:\d\d$/.test(s)) return "";
    const h = Number(s.slice(0, 2));
    const m = s.slice(3);
    return `${h % 12 === 0 ? 12 : h % 12}:${m}${h < 12 ? "am" : "pm"}`;
  }

  $: all = data.events;
  $: voteEvent = data.voteEvent;
  $: tally = data.tally;
  $: round = data.round;
  $: today = todayInLagos();
  $: now = all
    .filter((e) => dayOf(e.event_date) === today)
    .sort((a, b) => String(a.event_time).localeCompare(String(b.event_time)));
  $: next = all
    .filter((e) => dayOf(e.event_date) > today)
    .sort((a, b) => `${dayOf(a.event_date)} ${a.event_time}`.localeCompare(`${dayOf(b.event_date)} ${b.event_time}`))
    .slice(0, 5);
  $: confirmed = all
    .filter((e) => e.status === "verified")
    .sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0))
    .slice(0, 3);
  $: nothingAtAll = all.length === 0;
</script>

<svelte:head>
  <title>Feed — PHYSI</title>
</svelte:head>

<div class="tally-stage tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
  <div class="flex flex-wrap items-end justify-between gap-4">
    <div>
      <p class="kicker stage-kicker">CAMPUS LIVE / FEED</p>
      <h1 class="mt-1.5 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[64px]">
        WHAT MOVED.
      </h1>
      <p class="mt-2 max-w-[560px] text-sm leading-relaxed text-paper2/75">
        Say yes if you saw it too — real weight reaches quorum, then a block can seal it.
      </p>
    </div>
    {#if round}
      <div class="rounded-[2px] border border-white/15 bg-[#1b1410] px-4 py-2.5 text-right shadow-[0_14px_30px_rgba(0,0,0,.4)]">
        <p class="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-ink">ROUND {round.round}</p>
        <p class="mt-1 font-mono text-[12px] text-ink">
          {Math.floor(Math.max(0, Number(round.ends_in_secs) || 0) / 60)}:{String(
            Math.max(0, Number(round.ends_in_secs) || 0) % 60
          ).padStart(2, "0")} LEFT
        </p>
      </div>
    {/if}
  </div>

  <div class="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
    <div class="min-w-0">
      {#if voteEvent && tally}
        <LiveVote event={voteEvent} {tally} roundNumber={round?.round ?? null} />
      {:else}
        <div class="tally-card-cobalt tally-rise mt-6 p-5 sm:p-6">
          <p class="font-mono text-[9px] uppercase tracking-[0.14em] text-ink">EMPTY STATE / QUIET DAY</p>
          <h2 class="mt-2 font-display text-[26px] font-bold leading-none text-ink sm:text-[32px]">
            {nothingAtAll ? "NOBODY HAS POSTED YET." : "NOTHING IS WAITING."}
          </h2>
          <p class="mt-2 max-w-[42ch] text-sm leading-relaxed text-ink">
            {nothingAtAll ? "Post the first venue change." : "Every change is confirmed or dropped."}
          </p>
          <div class="mt-4 flex flex-col gap-2 sm:flex-row">
            <a href="/app/roadmap" class="tally-btn w-full sm:w-auto">POST A VENUE CHANGE</a>
            <a href="/app/roadmap" class="tally-btn tally-btn-secondary w-full sm:w-auto">SEE THE CAMPUS ROAD</a>
          </div>
        </div>
      {/if}

      {#if confirmed.length > 0}
        <section class="mt-7">
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink">JUST CONFIRMED</h2>
            <a href="/live" class="font-mono text-[10px] uppercase tracking-[0.06em] text-accent underline">THE CHAIN →</a>
          </div>
          <div class="mt-3 grid gap-3 sm:grid-cols-2">
            {#each confirmed as e (e.id)}
              <div class="tally-card-flat p-3.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-sage-ink">✓ CONFIRMED</span>
                  <span class="font-mono text-[9px] text-muted">
                    {e.block_round != null ? `SEALED · BLOCK #${e.block_round}` : "AWAITING BLOCK"}
                  </span>
                </div>
                <p class="mt-1.5 font-display text-[18px] font-semibold leading-[1.12] text-ink">{e.title}</p>
                <p class="mt-1 font-mono text-[9px] leading-relaxed text-muted">
                  {e.venue} · {clock(e.event_time)} · {dayOf(e.event_date)}
                </p>
              </div>
            {/each}
          </div>
        </section>
      {/if}

      {#if now.length > 0}
        <section class="mt-7">
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink">HAPPENING TODAY</h2>
            <span class="tally-tag">{now.length}</span>
          </div>
          <div class="mt-3 space-y-2.5">
            {#each now as e (e.id)}
              <div class="tally-card-flat px-4 py-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <p class="font-display text-[18px] font-semibold leading-[1.12] text-ink">{e.title}</p>
                    <p class="mt-1 font-mono text-[10px] leading-relaxed text-muted">
                      {e.venue}{clock(e.event_time) ? ` · ${clock(e.event_time)}` : ""}{e.scope_value ? ` · ${e.scope_value}` : ""}
                    </p>
                  </div>
                  <span class={`tally-tag shrink-0 ${e.status === "verified" ? "tally-tag-sage" : "tally-tag-oxide"}`}>
                    {e.status === "verified" ? "✓ CONFIRMED" : "PENDING"}
                  </span>
                </div>
              </div>
            {/each}
          </div>
        </section>
      {/if}

      {#if next.length > 0}
        <section class="mt-7">
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink">NEXT UP</h2>
            <a href="/app/roadmap" class="font-mono text-[10px] text-accent underline">Road</a>
          </div>
          <div class="mt-3 space-y-2.5">
            {#each next as e (e.id)}
              <div class="tally-card-flat px-4 py-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <p class="font-display text-[18px] font-semibold leading-[1.12] text-ink">{e.title}</p>
                    <p class="mt-1 font-mono text-[10px] leading-relaxed text-muted">
                      {e.venue} · {dayOf(e.event_date)} · {clock(e.event_time)}{e.scope_value ? ` · ${e.scope_value}` : ""}
                    </p>
                  </div>
                  <span class={`tally-tag shrink-0 ${e.status === "verified" ? "tally-tag-sage" : "tally-tag-oxide"}`}>
                    {e.status === "verified" ? "✓ CONFIRMED" : "PENDING"}
                  </span>
                </div>
              </div>
            {/each}
          </div>
        </section>
      {/if}
    </div>

    <aside class="flex flex-col gap-4">
      <HandleCard />
      <div class="tally-card-flat tally-rise p-4">
        <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">THE THREE TRUTHS</p>
        <div class="mt-3 grid grid-cols-3 gap-2 text-center">
          <div class="border border-border bg-paper px-2 py-3">
            <p class="font-display text-[28px] font-bold leading-none text-primary">01</p>
            <p class="mt-1 font-mono text-[8px] uppercase tracking-[0.08em] text-ink">VOTE</p>
          </div>
          <div class="border border-border bg-paper px-2 py-3">
            <p class="font-display text-[28px] font-bold leading-none text-accent">02</p>
            <p class="mt-1 font-mono text-[8px] uppercase tracking-[0.08em] text-ink">CONFIRM</p>
          </div>
          <div class="border border-border bg-paper px-2 py-3">
            <p class="font-display text-[28px] font-bold leading-none text-sage-ink">03</p>
            <p class="mt-1 font-mono text-[8px] uppercase tracking-[0.08em] text-ink">SEAL</p>
          </div>
        </div>
        <p class="mt-3 font-mono text-[8px] uppercase tracking-[0.1em] text-muted">Voting confirms · mining seals</p>
      </div>
    </aside>
  </div>
</div>
