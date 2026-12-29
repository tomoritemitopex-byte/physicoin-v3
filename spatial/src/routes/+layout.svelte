<script lang="ts">
  import "../app.css";
  import { onMount } from "svelte";
  import { page } from "$app/stores";
  import Scene from "$lib/scene/Scene.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { profile, token, initSessionSync } from "$lib/session";

  $: path = $page.url.pathname;
  $: signedIn = !!$token;

  const nav = [
    { href: "/app", label: "Feed", icon: "home", exact: true },
    { href: "/app/roadmap", label: "Road", icon: "road" },
    { href: "/app/mining", label: "Mine", icon: "pick" },
    { href: "/app/board", label: "Board", icon: "board" },
    { href: "/app/rounds", label: "Rounds", icon: "blocks" },
    { href: "/app/schedule", label: "Grid", icon: "calendar" },
  ];

  const mobileNav = [
    { href: "/app", label: "Feed", icon: "home", exact: true },
    { href: "/app/roadmap", label: "Road", icon: "road" },
    { href: "/app/mining", label: "Mine", icon: "pick" },
    { href: "/app/board", label: "Board", icon: "board" },
    { href: "/app/profile", label: "You", icon: "user" },
  ];

  const titles: Record<string, string> = {
    "/": "PHYSI — campus signal",
    "/app": "Feed — PHYSI",
    "/app/roadmap": "Road — PHYSI",
    "/app/mining": "Mine — PHYSI",
    "/app/profile": "Profile — PHYSI",
    "/app/board": "Board — PHYSI",
    "/app/rounds": "Rounds — PHYSI",
    "/app/schedule": "Grid — PHYSI",
    "/app/estate": "Estate — PHYSI",
    "/app/messages": "Messages — PHYSI",
    "/join": "Join — PHYSI",
    "/live": "Live — PHYSI",
  };
  $: title = titles[path] || "PHYSI";

  function isOn(href: string, exact = false): boolean {
    if (exact) return path === href;
    return path === href || path.startsWith(href + "/");
  }

  onMount(() => {
    initSessionSync();
  });
</script>

<svelte:head>
  <title>{title}</title>
</svelte:head>

<Scene />

<div class="app">
  <header class="chrome">
    <div class="chrome-inner">
      <a class="brand" href="/" aria-label="PHYSI home">
        <span class="brand-mark"><span>P</span></span>
        <span class="brand-name">PHYSI</span>
      </a>

      <nav class="nav" aria-label="Primary">
        {#each nav as item}
          <a class="nav-link" class:on={isOn(item.href, item.exact)} href={item.href}>
            <Icon name={item.icon} size={16} />
            <span>{item.label}</span>
          </a>
        {/each}
        <span class="nav-sep" aria-hidden="true"></span>
        <a class="nav-sub" class:on={isOn("/app/estate")} href="/app/estate">Estate</a>
        <a class="nav-sub" class:on={isOn("/app/messages")} href="/app/messages">DMs</a>
      </nav>

      <div class="chrome-right">
        <a class="live-chip" href="/live" aria-label="Live chain">
          <span class="pulse-dot" class:pulse-dot--quiet={!signedIn}></span>
          <span>live</span>
        </a>
        <a class="wallet-chip" href="/app/profile">
          {#if $profile}
            <i></i>
            <b>@{$profile.nickname}</b>
          {:else}
            <span>join</span>
          {/if}
        </a>
      </div>
    </div>
  </header>

  <main>
    <slot />
  </main>

  <footer class="foot">
    <span>PHYSI · student-powered campus signal · advisory, not official</span>
    <div class="foot-links">
      <a href="/app/estate">Estate</a>
      <a href="/app/rounds">Chain</a>
      <a href="/live">Live</a>
      <a href="/app/profile">Wallet</a>
    </div>
  </footer>
</div>

<nav class="mobile-nav" aria-label="Mobile">
  <div class="mobile-nav-inner">
    {#each mobileNav as item}
      <a class="mobile-link" class:on={isOn(item.href, item.exact)} href={item.href}>
        <Icon name={item.icon} size={18} />
        <span>{item.label}</span>
      </a>
    {/each}
  </div>
</nav>
