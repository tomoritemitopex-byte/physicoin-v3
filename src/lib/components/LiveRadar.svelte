<script lang="ts">
  import { onMount } from "svelte";

  type Signal = {
    id: string;
    title: string;
    venue: string;
    event_date: string;
    event_time: string;
    status: string;
    severity?: string;
    scope_type: string;
    scope_value?: string | null;
    yes: number;
    no: number;
    required: number;
    created_at?: string;
  };

  export let signals: Signal[] = [];
  export let round: any = null;

  const ROTATION_MS = 6000;
  let index = 0;
  let paused = false;
  let reducedMotion = false;

  $: if (index >= signals.length) index = 0;
  $: signal = signals[index];
  $: required = Math.max(1, Number(signal?.required ?? 0) || 1);
  $: quorum = signal ? Number(signal.yes) >= required : false;

  function nextIndex() {
    if (signals.length <= 1) return;
    index = (index + 1) % signals.length;
  }

  onMount(() => {
    reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setInterval(() => {
      if (!paused && !reducedMotion) nextIndex();
    }, ROTATION_MS);
    return () => clearInterval(timer);
  });
</script>

<section
  aria-label="Live campus signals"
  class="border-t border-white/10 py-9"
  onmouseenter={() => (paused = true)}
  onmouseleave={() => (paused = false)}
  onfocusin={() => (paused = true)}
  onfocusout={() => (paused = false)}
>
  <div class="mb-4 flex items-end justify-between gap-3">
    <div>
      <p class="kicker stage-kicker">LIVE CAMPUS SIGNALS</p>
      <h2 class="mt-1.5 font-display text-[30px] font-bold leading-none text-ink sm:text-[36px]">WHAT MOVED TODAY.</h2>
    </div>
    {#if signals.length > 0}
      <p class="font-mono text-[10px] tabular-nums text-paper2/60">
        {index + 1} / {signals.length}
      </p>
    {/if}
  </div>

  {#if signals.length === 0}
    <div role="status" aria-live="polite" class="tally-card-flat p-8 text-center">
      <p class="font-display text-[24px] font-bold leading-none text-ink">NOTHING HAS MOVED YET.</p>
      <p class="mt-2 text-sm leading-relaxed text-muted">Be the first to post a venue change.</p>
      <div class="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
        <a href="/app" class="tally-btn">OPEN FEED →</a>
        <a href="/join" class="tally-btn tally-btn-secondary">CREATE A HANDLE</a>
      </div>
    </div>
  {:else if signal}
    <div class="tally-card p-4 sm:p-5">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="break-words font-display text-[22px] font-bold leading-none text-ink">{signal.title}</p>
          <p class="mt-1 font-mono text-[10px] text-muted">
            {signal.venue} · {String(signal.event_date).slice(0, 10)} · {String(signal.event_time).slice(0, 5)}
          </p>
        </div>
        <span class={`tally-tag shrink-0 ${signal.status === "verified" ? "tally-tag-sage" : "tally-tag-oxide"}`}>
          {signal.status === "verified" ? "✓ VERIFIED" : "PENDING"}
        </span>
      </div>

      <div class="mt-4">
        <div class="flex items-center justify-between font-mono text-[9px] text-muted">
          <span>WEIGHT</span>
          <span class="font-semibold text-ink">{Number(signal.yes)} / {required}</span>
        </div>
        <div class="mt-2 h-2.5 border border-ink bg-paper2 p-[1px]">
          <div
            class="h-full bg-accent"
            style={`width: ${Math.min(100, Math.max(0, Math.round((Number(signal.yes) / required) * 100)))}%`}
          ></div>
        </div>
        <p class="mt-2 font-mono text-[9px] text-muted">
          {quorum
            ? "Quorum reached — weight meets requirement."
            : `${Math.max(0, required - Number(signal.yes))} weight for quorum`}
        </p>
      </div>

      <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          {#if signals.length > 1}
            <button
              type="button"
              onclick={() => (index = (index - 1 + signals.length) % signals.length)}
              aria-label="Previous signal"
              disabled={reducedMotion}
              class="tally-btn tally-btn-secondary min-h-[36px] !px-3">‹</button
            >
            <button
              type="button"
              onclick={nextIndex}
              aria-label="Next signal"
              disabled={reducedMotion}
              class="tally-btn tally-btn-secondary min-h-[36px] !px-3">›</button
            >
          {/if}
          {#if signals.length > 1}
            <div role="tablist" aria-label="Signal indicators" class="ml-1 flex gap-1.5">
              {#each signals as _, i (i)}
                <button
                  type="button"
                  onclick={() => (index = i)}
                  aria-label={`Show signal ${i + 1} of ${signals.length}`}
                  aria-current={i === index ? "true" : undefined}
                  class={`h-2 w-2 rounded-full border border-ink ${i === index ? "bg-primary" : "bg-paper2"}`}
                ></button>
              {/each}
            </div>
          {/if}
        </div>
        <a href="/app" class="tally-link font-mono text-[10px] uppercase tracking-[0.08em]">OPEN IN FEED →</a>
      </div>
    </div>
  {/if}

  {#if round && signals.length > 0}
    <div class="mt-5 border-l-2 border-primary pl-4">
      <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">CURRENT ROUND</p>
      <p class="mt-1 font-mono text-[11px] text-paper2/70">
        Round #{round.round} · bar {round.difficulty} · closes in {round.ends_in_secs != null
          ? Math.max(0, round.ends_in_secs)
          : "—"}s
      </p>
    </div>
  {/if}
</section>
