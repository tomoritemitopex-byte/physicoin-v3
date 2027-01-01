<script lang="ts">
  import AppNav from "$lib/components/AppNav.svelte";
</script>

<div class="flex min-h-screen flex-col text-ink">
  <AppNav />
  <main class="flex-1 pb-24 lg:pb-0">
    <slot />
  </main>
  <footer class="app-footer border-t border-border px-4 pb-24 pt-6 text-center font-mono text-[10px] tracking-[0.04em] text-muted lg:pb-6">
    <span class="mx-auto block max-w-[1280px] sm:px-6 lg:px-8">
      PHYSI · advisory, not official university communication · <a href="/terms" class="underline">terms</a>
    </span>
  </footer>
</div>
