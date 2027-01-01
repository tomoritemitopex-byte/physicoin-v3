<script lang="ts">
  import { onMount } from "svelte";

  type Saved = { nickname?: string; programme?: string; level?: string; mining_balance?: string };
  let profile: Saved | null = null;

  onMount(() => {
    function read() {
      try {
        const raw = localStorage.getItem("physi_profile");
        profile = raw ? (JSON.parse(raw) as Saved) : null;
      } catch {
        profile = null;
      }
    }
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  });
</script>

<div class="tally-card-flat tally-rise p-4">
  <p class="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">YOUR HANDLE</p>
  {#if profile?.nickname}
    <p class="mt-1 font-display text-[22px] font-bold leading-none text-ink">@{profile.nickname}</p>
    <p class="mt-2 font-mono text-[9px] text-muted">
      {[profile.programme, profile.level].filter(Boolean).join(" · ")}{profile.mining_balance != null
        ? ` · ${Number(profile.mining_balance).toFixed(1)} $PHY`
        : ""}
    </p>
    <p class="mt-2 text-[12px] leading-snug text-muted">Your weight counts once per notice.</p>
  {:else}
    <p class="mt-1 font-display text-[22px] font-bold leading-none text-ink">NO HANDLE YET.</p>
    <p class="mt-2 text-[12px] leading-snug text-muted">Create a handle to vote with real weight.</p>
    <a href="/app/profile" class="tally-link mt-2 inline-block font-mono text-[10px] uppercase tracking-[0.08em]">GO TO PROFILE →</a>
  {/if}
</div>
