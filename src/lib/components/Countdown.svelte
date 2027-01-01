<script lang="ts">
  import { onMount } from "svelte";

  export let seconds: number;
  export let className = "";

  let left = Math.max(0, seconds);
  let timer: ReturnType<typeof setInterval> | null = null;

  function start() {
    if (timer) clearInterval(timer);
    left = Math.max(0, seconds);
    timer = setInterval(() => {
      left = left <= 1 ? 0 : left - 1;
    }, 1000);
  }

  $: if (seconds !== undefined) start();
  onMount(() => () => {
    if (timer) clearInterval(timer);
  });

  $: m = Math.floor(left / 60);
  $: s = String(left % 60).padStart(2, "0");
</script>

<span class={`tnum ${className}`}>{m}:{s}</span>
