<script lang="ts">
  import { page } from "$app/stores";

  function placeOf(path: string): string {
    if (path === "/app") return "feed";
    if (path.startsWith("/app/roadmap")) return "road";
    if (path.startsWith("/app/mining")) return "mine";
    if (path.startsWith("/app/profile")) return "profile";
    if (path.startsWith("/join")) return "join";
    if (path === "/") return "home";
    return "feed";
  }

  $: place = placeOf($page.url.pathname || "/");
</script>

<!-- One persistent world: far plane, key light, grid floor and horizon. -->
<div class="space-world" data-place={place} aria-hidden="true">
  <div class="space-nebula"></div>
  <div class="space-stars"></div>
  <div class="space-keylight"></div>
  <div class="space-horizon"></div>
  <div class="space-floor">
    <div class="space-grid"></div>
  </div>
</div>
