<script lang="ts">
  import type { PageData } from "./$types";
  import Countdown from "$lib/components/Countdown.svelte";
  import LiveRadar from "$lib/components/LiveRadar.svelte";

  export let data: PageData;

  $: round = data.round;
  $: verified = data.verified;
  $: totalEvents = data.totalEvents;
  $: users = data.users;
  $: mined = data.mined;
  $: bar = data.bar;
  $: barPct = data.barPct;
  $: leaders = data.leaders;
  $: signals = data.signals;

  const steps = [
    { n: "01", t: "Post the move", d: "Drop the venue change once." },
    { n: "02", t: "Students verify", d: "Real weight reaches quorum." },
    { n: "03", t: "The chain seals it", d: "Lowest ticket wins. The block is sealed." },
  ];

  const features = [
    ["THE ROAD", "Tap a hall to open its notices."],
    ["THE GRID", "No hall double-booked. No score of zero."],
    ["THE TICKET", "Lowest ticket wins. Luck is verifiable."],
    ["THE CHAIN", "Every block carries prev_hash and tx_root."],
  ];
</script>

<svelte:head>
  <title>PHYSI — The Moving House</title>
</svelte:head>

<div class="tally-stage min-h-screen text-ink">
  <header class="border-b border-white/10 bg-[#14110e]/85 backdrop-blur-md">
    <div class="mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
      <a href="/" class="flex items-center gap-2.5" aria-label="PHYSI home">
        <span aria-hidden="true" class="h-[18px] w-[18px] rounded-[2px] bg-primary"></span>
        <span class="font-display text-[20px] font-bold leading-none tracking-[0.04em] text-ink">PHYSI</span>
        <span class="hidden border-l border-white/15 pl-3 font-mono text-[10px] tracking-[0.1em] text-paper2/60 sm:inline">
          THE TALLY HOUSE
        </span>
      </a>
      <nav class="hidden items-center gap-6 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] lg:flex" aria-label="Four doors">
        <a href="/app/roadmap" class="text-paper2/65 hover:text-ink">ROAD</a>
        <a href="/app" class="text-paper2/65 hover:text-ink">FEED</a>
        <a href="/app/mining" class="text-paper2/65 hover:text-ink">MINE</a>
        <a href="/app/profile" class="text-paper2/65 hover:text-ink">PROFILE</a>
      </nav>
      <a href="/app" class="tally-btn min-h-[40px] px-3 text-[10px]">ENTER FEED →</a>
    </div>
  </header>

  <div class="brutal-marquee" aria-hidden="true">
    <div class="brutal-marquee__track">
      {#each [0, 1] as k (k)}
        <span class="inline-flex items-center gap-8">
          <span>● ROUND {round ? `#${round.round}` : "SYNCING"}</span>
          <span>● {round ? `${round.lattice_order}×${round.lattice_order} GRID` : "GRID LOADING"}</span>
          <span>● BAR {round ? round.difficulty : "—"}</span>
          <span>● {verified} VERIFIED SLIPS</span>
          <span>● LOWEST TICKET WINS</span>
          <span>● ADVISORY — NOT OFFICIAL UNIVERSITY COMMUNICATION</span>
        </span>
      {/each}
    </div>
  </div>

  <main class="tally-scene mx-auto max-w-[1180px] px-4 sm:px-6">
    <section class="grid gap-10 py-10 lg:grid-cols-[1.08fr_.92fr] lg:items-center lg:py-14">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="tally-tag tally-tag-oxide">● LIVE FEED</span>
          <span class="tally-tag">{users} WALLETS</span>
          <span class="tally-tag">{totalEvents} SLIPS</span>
          <span class="tally-tag tally-tag-cobalt">ADVISORY</span>
        </div>

        <h1 class="mt-5 font-display text-[52px] font-bold leading-[0.86] tracking-[-0.04em] text-ink sm:text-[78px] lg:text-[88px]">
          WHAT MOVED.
          <br /> SEALED
          <br /> BY VOTE.
        </h1>

        <p class="mt-5 max-w-[540px] text-[16px] leading-7 text-paper2/78">
          A public notice for what moved. Votes have weight. Blocks get sealed.
          <span class="font-semibold text-ink">The coin is kept, not spent.</span>
        </p>

        <div class="mt-6 flex flex-wrap items-center gap-3">
          <a href="/app" class="tally-btn">SEE WHAT MOVED →</a>
          <a href="/join" class="tally-btn tally-btn-secondary">CREATE A HANDLE</a>
          <a href="/live" class="tally-link font-mono text-[10px] uppercase tracking-[0.08em]">WATCH THE CHAIN LIVE</a>
        </div>

        <div class="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {#each [["Wallets", users], ["Slips", totalEvents], ["Verified", verified], ["Proofs", mined]] as [label, value] (label)}
            <div class="tally-card-flat num-object px-3 py-3">
              <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">{label}</p>
              <p class="mt-1 font-display text-[28px] font-bold leading-none text-ink">{value}</p>
            </div>
          {/each}
        </div>
      </div>

      <div class="relative">
        <div class="tally-float depth-seal relative mx-auto flex h-[300px] w-full max-w-[440px] items-center justify-center sm:h-[410px]">
          <div class="absolute right-2 top-2 h-[200px] w-[200px] rounded-full border border-white/10 bg-[#0b1730] sm:right-6 sm:h-[260px] sm:w-[260px]" aria-hidden="true"></div>
          <div
            class="tally-seal tally-seal-big absolute right-0 top-0 h-[200px] w-[200px] !shadow-[0_0_46px_rgba(255,180,84,0.45)] sm:right-3 sm:top-3 sm:h-[260px] sm:w-[260px]"
            aria-hidden="true"
          >
            <div class="text-center">
              <p class="font-display text-[42px] font-extrabold leading-[0.86] sm:text-[56px]">TRUE</p>
              <p class="mt-1 font-mono text-[9px] tracking-[0.3em] sm:text-[11px]">BY VOTE</p>
            </div>
          </div>
          <div
            class="tally-float depth-ticket tally-ticket absolute bottom-8 left-0 rounded-[2px] border-2 border-ink bg-accent px-5 py-4 sm:bottom-10 sm:left-3"
            aria-hidden="true"
          >
            <p class="font-mono text-[9px] font-semibold tracking-[0.2em] text-white">ADMIT ONE</p>
            <p class="mt-1 font-mono text-[9px] tracking-[0.06em] text-white">CAMPUS TRUTH</p>
          </div>
          <div class="absolute bottom-0 right-4 hidden rounded-[12px] border border-white/15 bg-[#0b1730]/90 px-3 py-2 shadow-[0_14px_26px_rgba(0,0,0,.45)] sm:block">
            <p class="font-mono text-[8px] tracking-[0.1em] text-muted">ONE EVENT · ONE BLOCK</p>
          </div>
        </div>

        <div class="tally-card tally-rise mt-5 p-4 sm:p-5">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="font-mono text-[9px] uppercase tracking-[0.14em] text-primary">CURRENT ROUND</p>
              <p class="mt-1 font-display text-[44px] font-bold leading-none text-ink">
                {round ? `#${round.round}` : "—"}
              </p>
            </div>
            <div class="text-right">
              <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">CLOSES IN</p>
              <p class="mt-1 font-display text-[30px] font-bold leading-none text-ink">
                {#if round}
                  <Countdown seconds={round.ends_in_secs} />
                {:else}
                  —:—
                {/if}
              </p>
            </div>
          </div>

          <div class="mt-4 border-t border-border pt-3">
            <div class="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.1em]">
              <span class="text-muted">ENTRY BAR</span>
              <span class="font-semibold text-ink">{round ? `${round.difficulty} / ${bar}` : "—"}</span>
            </div>
            <div class="mt-2 h-2.5 border border-ink bg-paper2 p-[1px]">
              <div class="h-full bg-accent" style={`width: ${barPct}%`}></div>
            </div>
            <p class="mt-2 font-mono text-[9px] leading-relaxed text-muted">
              Lower ticket wins at close. Every entry is recomputed server-side — claimed scores are never trusted.
            </p>
          </div>

          <div class="mt-4 grid grid-cols-2 gap-2">
            <div class="border border-border bg-paper px-3 py-2">
              <p class="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">LEADER</p>
              <p class="mt-1 truncate font-mono text-[11px] font-semibold text-ink">
                {round?.leader ? `0x${String(round.leader.ticket).slice(0, 10)}…` : "be first"}
              </p>
            </div>
            <div class="border border-border bg-paper px-3 py-2">
              <p class="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">REWARD</p>
              <p class="mt-1 font-mono text-[11px] font-semibold text-ink">+{round?.reward ?? 1} $PHY</p>
            </div>
            <div class="col-span-2 border border-border bg-paper px-3 py-2">
              <p class="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">PREV BLOCK</p>
              <p class="mt-1 truncate font-mono text-[11px] font-semibold text-ink">
                {round?.prev_hash ? String(round.prev_hash).slice(0, 26) : "GENESIS"}
              </p>
            </div>
          </div>

          <a href="/app/mining" class="tally-btn mt-4 w-full">MINE THIS ROUND →</a>
        </div>
      </div>
    </section>

    <div class="tally-float depth-card">
      <LiveRadar {signals} {round} />
    </div>

    <section class="border-t border-white/10 py-10">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="kicker stage-kicker">THE PROTOCOL</p>
          <h2 class="mt-2 font-display text-[32px] font-bold leading-none text-ink sm:text-[40px]">FROM RUMOUR TO SIGNAL.</h2>
        </div>
        <p class="max-w-sm text-sm leading-6 text-paper2/75">Every update shows its real weight.</p>
      </div>
      <div class="mt-6 grid gap-4 md:grid-cols-3">
        {#each steps as s (s.n)}
          <article class="tally-card tally-rise p-5">
            <span class="font-mono text-[10px] font-semibold text-primary">/{s.n}</span>
            <h3 class="mt-8 font-display text-[24px] font-bold leading-none">{s.t}</h3>
            <p class="mt-2 text-sm leading-6 text-muted">{s.d}</p>
          </article>
        {/each}
      </div>
    </section>

    <section class="border-t border-white/10 py-10">
      <div>
        <p class="kicker stage-kicker">UNDER THE HOOD</p>
        <h2 class="mt-2 font-display text-[32px] font-bold leading-none text-ink sm:text-[40px]">FOUR THINGS THAT ACTUALLY HOLD.</h2>
      </div>
      <div class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {#each features as [t, d], i (t)}
          <article class="tally-card-flat tally-rise p-4">
            <p class="font-mono text-[9px] tracking-[0.1em] text-primary">{String(i + 1).padStart(2, "0")}</p>
            <h3 class="mt-3 font-display text-[20px] font-bold leading-none">{t}</h3>
            <p class="mt-2 text-[13px] leading-6 text-muted">{d}</p>
          </article>
        {/each}
      </div>
    </section>

    <section class="grid gap-4 border-t border-white/10 py-10 lg:grid-cols-[1.1fr_.9fr]">
      <div class="tally-card p-5">
        <div class="flex items-center justify-between">
          <div>
            <p class="kicker">TOP MINERS</p>
            <h2 class="mt-1 font-display text-[28px] font-bold leading-none">THE BOARD</h2>
          </div>
        </div>
        <div class="mt-4">
          {#if leaders.length === 0}
            <p class="py-6 text-center font-mono text-[10px] text-muted">No winners yet.</p>
          {:else}
            <div class="grid gap-2 sm:grid-cols-2">
              {#each leaders as l, i (i)}
                <div class="num-object flex items-center gap-3 p-3">
                  <span class="font-display text-[34px] font-extrabold leading-none text-sage-ink">{i + 1}</span>
                  <span class="min-w-0 flex-1">
                    <span class="block truncate font-mono text-sm font-semibold">@{l.nickname}</span>
                    <span class="block font-mono text-[9px] text-muted">best {l.best_score} · {l.wins}W</span>
                  </span>
                  <span class="font-display text-[20px] font-bold text-gold">+{Number(l.earned).toFixed(2)}</span>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      </div>

      <div class="grid gap-3">
        <a href="/app/roadmap" class="tally-card flex items-center justify-between gap-3 p-4">
          <div>
            <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">DOOR ONE</p>
            <h3 class="mt-1 font-display text-[24px] font-bold leading-none">THE ROAD</h3>
            <p class="mt-1 text-sm text-muted">Campus map, hall notices, verify what you see.</p>
          </div>
          <span class="font-display text-3xl">→</span>
        </a>
        <a href="/app" class="tally-card flex items-center justify-between gap-3 p-4">
          <div>
            <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">DOOR TWO</p>
            <h3 class="mt-1 font-display text-[24px] font-bold leading-none">THE FEED</h3>
            <p class="mt-1 text-sm text-muted">Vote yes or no; weighted quorum confirms the move.</p>
          </div>
          <span class="font-display text-3xl">→</span>
        </a>
        <a href="/app/mining" class="tally-card-ink flex items-center justify-between gap-3 p-4">
          <div>
            <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-paper2">DOOR THREE</p>
            <h3 class="mt-1 font-display text-[24px] font-bold leading-none text-ink">THE MINE</h3>
            <p class="mt-1 text-sm text-paper2">Grind a ticket, win the round, seal a block.</p>
          </div>
          <span class="font-display text-3xl text-ink">→</span>
        </a>
        <a href="/app/profile" class="tally-card flex items-center justify-between gap-3 p-4">
          <div>
            <p class="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">DOOR FOUR</p>
            <h3 class="mt-1 font-display text-[24px] font-bold leading-none">PROFILE</h3>
            <p class="mt-1 text-sm text-muted">Your handle, the $PHY wallet and the kept coin.</p>
          </div>
          <span class="font-display text-3xl">→</span>
        </a>
      </div>
    </section>

    <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-7 font-mono text-[10px] tracking-[0.06em] text-paper2/60">
      <span>PHYSI / THE TALLY HOUSE</span>
      <span>$PHY has no cash value · advisory, not official · <a href="/terms" class="underline">terms</a></span>
    </footer>
  </main>
</div>
