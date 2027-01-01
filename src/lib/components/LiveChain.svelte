<script lang="ts">
  import { onMount } from "svelte";

  type Block = { number: number; status: string; ends_at: string | null };
  type Win = {
    number: number;
    winning_ticket: string;
    prev_hash: string | null;
    winning_score: number | null;
    winner: string | null;
    ends_at: string | null;
  };
  type ChainCheck = { valid: boolean | null; brokenAt?: number | null; checked: number };

  export let blocks: Block[] = [];
  export let wins: Win[] = [];
  export let chain: ChainCheck = { valid: null, checked: 0 };
  export let confirmed = 0;
  export let students = 0;
  export let mined = 0;

  let checking = false;
  let checkedAgo: number | null = null;
  let err = false;

  const CHAMFER = "polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)";

  function short(h: string | null | undefined, head = 6, tail = 4): string {
    if (!h) return "—";
    if (h === "GENESIS") return "genesis";
    const s = String(h);
    return s.length <= head + tail ? s : `${s.slice(0, head)}…${s.slice(-tail)}`;
  }
  function when(iso: string | null): string {
    if (!iso) return "";
    const t = Date.parse(iso);
    if (Number.isNaN(t)) return "";
    const secs = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (secs < 60) return `${secs}s`;
    const mins = Math.round(secs / 60);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.round(mins / 60);
    if (hrs < 48) return `${hrs}h`;
    return `${Math.round(hrs / 24)}d`;
  }

  async function poll() {
    try {
      const r = await fetch("/api/rounds?limit=6", { cache: "no-store" });
      const j = await r.json();
      if (j.ok && Array.isArray(j.rounds)) {
        blocks = j.rounds.map((b: any) => ({
          number: Number(b.number) || 0,
          status: String(b.status || ""),
          ends_at: b.ends_at ? new Date(b.ends_at).toISOString() : null,
        }));
        err = false;
      } else err = true;
    } catch {
      err = true;
    }
  }

  async function check() {
    checking = true;
    try {
      const r = await fetch("/api/rounds?view=chain&limit=500", { cache: "no-store" });
      const j = await r.json();
      if (j.ok) {
        chain = { valid: j.valid, brokenAt: j.brokenAt ?? null, checked: Number(j.checked) || 0 };
        checkedAgo = 0;
      }
    } catch {
      err = true;
    } finally {
      checking = false;
    }
  }

  onMount(() => {
    const id = setInterval(poll, 6000);
    return () => clearInterval(id);
  });

  $: height = blocks[0]?.number ?? 0;
</script>

<svelte:head>
  <title>PHYSI — live PhysiChain</title>
  <meta
    name="description"
    content="Watch the PhysiChain block chain seal in real time. Blocks sealed by students, verified by the cohort. Advisory, not official university communication."
  />
</svelte:head>

<div class="min-h-screen">
  <div class="mx-auto max-w-5xl px-5 pb-16 pt-6 sm:px-8">
    <div class="flex items-center justify-between gap-3 border-b border-wire pb-4">
      <div class="flex items-center gap-2.5">
        <span class="grid h-8 w-8 place-items-center border border-ion-primary/60 font-display text-sm text-ion-primary">P</span>
        <span class="font-mono text-[11px] tracking-[0.2em] text-plasma/80">PHYSI / CHAIN</span>
      </div>
      <div class="flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] text-plasma/50">
        <span
          class={`inline-block h-2 w-2 rounded-full ${err ? "bg-ion-secondary" : "animate-pulse bg-ion-primary shadow-[0_0_8px_rgba(0,240,255,0.6)]"}`}
        ></span>
        {err ? "reconnecting" : "live"}
      </div>
    </div>

    <div class="pt-10 sm:pt-14">
      <p class="font-mono text-[11px] tracking-[0.16em] text-ion-primary">Blocks sealed</p>
      <p class="mt-2 font-display text-[clamp(3.5rem,15vw,9rem)] leading-[0.85] tracking-[-0.04em] tabular-nums text-plasma" aria-live="polite">
        {height ? height.toLocaleString("en-US") : "—"}
      </p>
      <p class="mt-4 max-w-[40ch] font-mono text-[12px] leading-relaxed tracking-[0.04em] text-plasma/45">
        One every 120 seconds · empty blocks still chain.
      </p>
    </div>

    <div class="mt-9 grid grid-cols-3 gap-px bg-wire">
      <div class="bg-void-lattice/80 p-4">
        <p class="font-mono text-[10px] font-medium tracking-[0.06em] text-plasma/40">Sealed by a student</p>
        <p class="mt-1 font-mono text-2xl font-bold tabular-nums leading-none text-ion-primary">{mined}</p>
        <p class="mt-1.5 hidden font-mono text-[10px] text-plasma/35 sm:block">winning tickets</p>
      </div>
      <div class="bg-void-lattice/80 p-4">
        <p class="font-mono text-[10px] font-medium tracking-[0.06em] text-plasma/40">Changes confirmed</p>
        <p class="mt-1 font-mono text-2xl font-bold tabular-nums leading-none text-plasma">{confirmed}</p>
        <p class="mt-1.5 hidden font-mono text-[10px] text-plasma/35 sm:block">weighted quorum</p>
      </div>
      <div class="bg-void-lattice/80 p-4">
        <p class="font-mono text-[10px] font-medium tracking-[0.06em] text-plasma/40">Students</p>
        <p class="mt-1 font-mono text-2xl font-bold tabular-nums leading-none text-plasma">{students}</p>
        <p class="mt-1.5 hidden font-mono text-[10px] text-plasma/35 sm:block">handles, no emails</p>
      </div>
    </div>

    <div class="relative mt-9">
      <div
        aria-hidden="true"
        class={`absolute inset-0 bg-wire ${chain.valid === true ? "shadow-[0_0_28px_rgba(0,240,255,0.10)]" : chain.valid === false ? "shadow-[0_0_28px_rgba(112,0,255,0.14)]" : ""}`}
        style={`clip-path: ${CHAMFER}`}
      ></div>
      <div class="relative bg-void-lattice/80 backdrop-blur-sm" style={`clip-path: ${CHAMFER}; margin: 1px`}>
        <div class="flex items-center justify-between border-b border-wire px-4 py-2">
          <span class="font-mono text-[10px] font-medium tracking-[0.06em] text-ion-primary">Chain check</span>
          <span class="font-mono text-[10px] tracking-[0.05em] text-plasma/40">
            {chain.valid === true ? "Valid" : chain.valid === false ? "Broken" : "Unchecked"}
          </span>
        </div>
        <div class="p-5 sm:p-6">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div class="min-w-0">
              <p class="font-mono text-[10px] tracking-[0.08em] text-plasma/40">Chain check</p>
              <p
                class={`mt-2 font-display text-xl tracking-tight sm:text-2xl ${
                  chain.valid === true ? "text-ion-primary" : chain.valid === false ? "text-ion-secondary" : "text-plasma"
                }`}
              >
                {chain.valid === true
                  ? "Every link matches."
                  : chain.valid === false
                    ? `Broken at ${chain.brokenAt}.`
                    : "Not checked yet."}
              </p>
              <p class="mt-1 font-mono text-[11px] text-plasma/45">
                {chain.checked ? `${chain.checked} blocks walked` : "—"}{checkedAgo !== null ? " · just now" : ""}
              </p>
            </div>
            <button onclick={check} disabled={checking} class="ion-btn min-w-[170px]">
              {checking ? "Walking…" : "Check it yourself"}
            </button>
          </div>
          <p class="mt-4 border-t border-wire pt-3 font-mono text-[10px] leading-relaxed text-plasma/40">
            Each block carries the hash of the ticket before it. Change one and every later block fails this check.
          </p>
        </div>
      </div>
    </div>

    <div class="mt-9">
      <div class="flex items-baseline justify-between gap-3">
        <p class="font-mono text-[10px] tracking-[0.08em] text-plasma/45">The record</p>
        <p class="font-mono text-[10px] tracking-[0.06em] text-plasma/30">newest first</p>
      </div>
      <div class="mt-3 divide-y divide-wire border-y border-wire">
        {#if wins.length > 0}
          {#each wins as w (w.number)}
            <div class="flex items-center gap-3 py-3 font-mono text-[12px]">
              <span class="w-16 shrink-0 tabular-nums text-plasma/45">#{w.number}</span>
              <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-ion-primary shadow-[0_0_6px_rgba(0,240,255,0.5)]"></span>
              <span class="min-w-0 flex-1 truncate">
                {#if w.winner}
                  <span class="text-plasma">@{w.winner}</span>
                {:else}
                  <span class="text-plasma/45">sealed</span>
                {/if}
                <span class="text-ion-primary">{short(w.winning_ticket, 8, 6)}</span>
              </span>
              <span class="hidden shrink-0 text-plasma/35 sm:inline">← {short(w.prev_hash)}</span>
              <span class="w-10 shrink-0 text-right text-[10px] text-plasma/35">{when(w.ends_at)}</span>
            </div>
          {/each}
        {:else}
          <div class="py-8 text-center">
            <p class="font-mono text-[11px] tracking-[0.08em] text-plasma/50">No student block yet.</p>
            <p class="mt-2 font-mono text-[10px] leading-relaxed text-plasma/35">The first winning ticket is the first line here.</p>
            <a href="/app/mining" class="ion-btn mt-4 min-h-[40px] px-4 text-[10px]">Mine the next one →</a>
          </div>
        {/if}
      </div>
    </div>

    <div class="mt-9">
      <div class="flex items-baseline justify-between gap-3">
        <p class="font-mono text-[10px] tracking-[0.08em] text-plasma/45">The clock</p>
        <p class="font-mono text-[10px] tracking-[0.06em] text-plasma/30">last 6 blocks</p>
      </div>
      <div class="mt-3 divide-y divide-wire border-y border-wire">
        {#each blocks as b (b.number)}
          {@const isOpen = b.status === "open"}
          <div class="flex items-center gap-3 py-2 font-mono text-[11px]">
            <span class="w-16 shrink-0 tabular-nums text-plasma/45">#{b.number}</span>
            <span class={`h-1.5 w-1.5 shrink-0 rounded-full ${isOpen ? "bg-ion-secondary" : "bg-plasma/20"}`}></span>
            <span class={`min-w-0 flex-1 truncate ${isOpen ? "text-ion-secondary" : "text-plasma/35"}`}>
              {isOpen ? "open · taking votes" : "sealed · empty"}
            </span>
            <span class="w-10 shrink-0 text-right text-[10px] text-plasma/35">{when(b.ends_at)}</span>
          </div>
        {/each}
        {#if blocks.length === 0}
          <p class="py-6 text-center font-mono text-[11px] tracking-[0.06em] text-plasma/35">Waiting for the first block.</p>
        {/if}
      </div>
    </div>

    <p class="mt-6 font-mono text-[10px] leading-relaxed text-plasma/35">
      Most blocks are empty on purpose: the clock seals one every two minutes whether or not anyone is here, so an empty
      block is proof the chain was running — not proof someone was. The numbers above are the real ones, including the small
      ones.
    </p>

    <div class="mt-8 flex flex-wrap gap-2">
      <a href="/app" class="ion-btn ion-btn--secondary min-h-[44px] px-4 text-[10px]">← Open the app</a>
      <a href="/" class="ion-btn ion-btn--secondary min-h-[44px] px-4 text-[10px]">What is PhysiCoin</a>
    </div>
  </div>
</div>
