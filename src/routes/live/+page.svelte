<script lang="ts">
  import type { PageData } from "./$types";
  import LiveChain from "$lib/components/LiveChain.svelte";

  export let data: PageData;
</script>

<LiveChain
  blocks={data.blocks}
  wins={data.wins}
  chain={data.chain}
  confirmed={data.confirmed}
  students={data.students}
  mined={data.mined}
/>
