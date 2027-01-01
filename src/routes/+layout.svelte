<script lang="ts">
  import "../app.css";
  import "@fontsource/syne/400.css";
  import "@fontsource/syne/500.css";
  import "@fontsource/syne/600.css";
  import "@fontsource/syne/700.css";
  import "@fontsource/syne/800.css";
  import "@fontsource/space-grotesk/400.css";
  import "@fontsource/space-grotesk/500.css";
  import "@fontsource/space-grotesk/600.css";
  import "@fontsource/space-grotesk/700.css";
  import "@fontsource/ibm-plex-mono/400.css";
  import "@fontsource/ibm-plex-mono/500.css";
  import "@fontsource/ibm-plex-mono/600.css";
  import "@fontsource/ibm-plex-mono/700.css";
  import SpaceBackdrop from "$lib/components/SpaceBackdrop.svelte";
  import SpaceTransition from "$lib/components/SpaceTransition.svelte";
  import TallyDepth from "$lib/components/TallyDepth.svelte";
</script>

<SpaceBackdrop />
<TallyDepth />
<main class="relative z-10 flex-grow">
  <SpaceTransition>
    <slot />
  </SpaceTransition>
</main>
