<script lang="ts">
  import { page } from "$app/stores";

  const ORDER: Record<string, number> = {
    "/app/roadmap": 0,
    "/app": 1,
    "/app/mining": 2,
    "/app/profile": 3,
  };

  function placeOf(path: string): string {
    if (path === "/app") return "feed";
    if (path.startsWith("/app/roadmap")) return "road";
    if (path.startsWith("/app/mining")) return "mine";
    if (path.startsWith("/app/profile")) return "profile";
    if (path.startsWith("/join")) return "join";
    if (path === "/") return "home";
    return "feed";
  }

  $: pathname = $page.url.pathname || "/";
  $: place = placeOf(pathname);
  $: fly = ORDER[pathname] ?? (place === "home" ? -1 : place === "join" ? 4 : 1);
</script>

<!-- Camera-flight wrapper. The backdrop stays still; the place moves in. -->
{#key pathname}
  <div class="space-place" data-place={place} style={`--fly-x: ${fly}`}>
    <slot />
  </div>
{/key}
