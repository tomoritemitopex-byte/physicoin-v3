<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/stores";

  type Tab = { href: string; label: string; icon: "road" | "feed" | "mine" | "profile" };

  const TABS: ReadonlyArray<Tab> = [
    { href: "/app/roadmap", label: "Road", icon: "road" },
    { href: "/app", label: "Feed", icon: "feed" },
    { href: "/app/mining", label: "Mine", icon: "mine" },
    { href: "/app/profile", label: "Profile", icon: "profile" },
  ];

  $: pathname = $page.url.pathname || "";
  const isActive = (href: string) => pathname === href;

  let handle = "";
  let balance = "";

  onMount(() => {
    let alive = true;

    function read(): string | null {
      try {
        const raw = localStorage.getItem("physi_profile");
        const p = raw ? JSON.parse(raw) : null;
        handle = p?.nickname || "";
        balance = p?.mining_balance != null ? String(p.mining_balance) : "";
        return p?.id || null;
      } catch {
        return null;
      }
    }

    read();
    window.addEventListener("storage", read);

    async function refresh() {
      const id = read();
      if (!id || !alive) return;
      try {
        const r = await fetch(`/api/profile?id=${encodeURIComponent(id)}`);
        if (!r.ok) return;
        const j = await r.json();
        if (!alive || !j?.ok || !j.user) return;
        handle = j.user.nickname || "";
        if (j.user.mining_balance != null) balance = String(j.user.mining_balance);
        const raw = localStorage.getItem("physi_profile");
        const p = raw ? JSON.parse(raw) : null;
        if (p) localStorage.setItem("physi_profile", JSON.stringify({ ...p, mining_balance: j.user.mining_balance }));
      } catch {}
    }

    const t = setInterval(refresh, 20000);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener("storage", read);
    };
  });
</script>

<header class="sticky top-0 z-40 border-b border-white/10 bg-[#14110e]/92 backdrop-blur-md">
  <div class="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
    <a
      href="/"
      class="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#14110e]"
      aria-label="PHYSI home"
    >
      <span aria-hidden="true" class="h-[18px] w-[18px] rounded-[2px] bg-primary"></span>
      <span class="font-display text-[20px] font-bold leading-none tracking-[0.04em] text-ink">PHYSI</span>
      <span class="hidden border-l border-white/15 pl-3 font-mono text-[10px] tracking-[0.1em] text-paper2/60 sm:inline">
        THE TALLY HOUSE
      </span>
    </a>

    <nav class="hidden items-center gap-7 lg:flex" aria-label="Primary navigation">
      {#each TABS as t (t.href)}
        {@const active = isActive(t.href)}
        <a
          href={t.href}
          aria-current={active ? "page" : undefined}
          class={`inline-flex min-h-[44px] items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#14110e] ${
            active
              ? "text-[#5CEFFF] underline decoration-2 underline-offset-[6px]"
              : "text-paper2/65 hover:text-ink"
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            class="h-4 w-4"
          >
            {#if t.icon === "road"}
              <path d="M5 20c4-2 2-6 5-8s6 1 8-2 1-5 2-6" />
              <circle cx="5" cy="20" r="1.6" />
              <circle cx="19" cy="4" r="1.6" />
            {:else if t.icon === "feed"}
              <path d="M5 5h14v14H5z" />
              <path d="M8 9h8M8 12h8M8 15h5" />
            {:else if t.icon === "mine"}
              <path d="M4 20l8-8M12 12l7-7" />
              <path d="M14 4l6 6M13 5l6 6" />
              <path d="M4 15h5v5H4z" />
            {:else}
              <circle cx="12" cy="12" r="8" />
              <path d="M12 8v8M9.5 10.5h5M9.5 13.5h5" />
            {/if}
          </svg>
          <span>{t.label}</span>
        </a>
      {/each}
      {#if handle && balance}
        <span class="font-mono text-[10px] leading-none text-paper2">@{handle} · {Number(balance).toFixed(1)} $PHY</span>
      {/if}
    </nav>
  </div>
</header>

<nav
  class="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#14110e]/95 backdrop-blur-md lg:hidden"
  aria-label="Mobile navigation"
>
  <div class="mx-auto grid max-w-[560px] grid-cols-4">
    {#each TABS as t (t.href)}
      {@const active = isActive(t.href)}
      <a
        href={t.href}
        aria-current={active ? "page" : undefined}
        class={`flex min-h-[64px] flex-col items-center justify-center gap-1 border-t-2 px-1 py-2 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#14110e] ${
          active ? "border-[#5CEFFF] bg-white/[0.06] text-[#5CEFFF]" : "border-transparent text-paper2/60"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          class="h-5 w-5"
        >
          {#if t.icon === "road"}
            <path d="M5 20c4-2 2-6 5-8s6 1 8-2 1-5 2-6" />
            <circle cx="5" cy="20" r="1.6" />
            <circle cx="19" cy="4" r="1.6" />
          {:else if t.icon === "feed"}
            <path d="M5 5h14v14H5z" />
            <path d="M8 9h8M8 12h8M8 15h5" />
          {:else if t.icon === "mine"}
            <path d="M4 20l8-8M12 12l7-7" />
            <path d="M14 4l6 6M13 5l6 6" />
            <path d="M4 15h5v5H4z" />
          {:else}
            <circle cx="12" cy="12" r="8" />
            <path d="M12 8v8M9.5 10.5h5M9.5 13.5h5" />
          {/if}
        </svg>
        <span>{t.label}</span>
      </a>
    {/each}
  </div>
  <div class="h-[env(safe-area-inset-bottom)]"></div>
</nav>
