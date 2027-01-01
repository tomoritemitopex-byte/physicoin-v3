<script lang="ts">
  import type { PageData } from "./$types";
  import RoadClient from "$lib/components/RoadClient.svelte";

  export let data: PageData;
</script>

<svelte:head>
  <title>Road — PHYSI</title>
</svelte:head>

<div class="tally-stage min-h-screen">
  <div class="tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="kicker stage-kicker">THE CAMPUS / ROAD</p>
        <h1 class="mt-1.5 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[66px]">
          CAMPUS ROAD.
        </h1>
        <p class="mt-2 text-sm leading-relaxed text-paper2/75">Walk the trail stop by stop — clear a hall, earn your stars.</p>
      </div>
      <div class="text-right">
        <p class="font-display text-[38px] font-bold leading-[0.9] text-ink">{data.cleared} / {data.total}</p>
        <p class="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-paper2/65">HALLS CLEARED</p>
      </div>
    </div>

    <div class="mt-6">
      <RoadClient events={data.events} />
    </div>
  </div>
</div>
