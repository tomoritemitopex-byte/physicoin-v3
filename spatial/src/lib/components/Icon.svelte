<script lang="ts">
  export let name = "dot";
  export let size = 16;

  const paths: Record<string, string> = {
    home: "M3 11l9-8 9 8M5 10v10h14V10",
    road: "M5 21c0-7 14-7 14 0M5 3c0 7 14 7 14 0M12 7v3M12 14v3",
    pick: "M12 3l2.2 6.8H21l-5.5 4 2.1 6.7L12 16.5 6.4 20.5l2.1-6.7L3 9.8h6.8z",
    user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-7 8-7s8 3 8 7",
    board: "M4 4h16v16H4zM8 8h8M8 12h8M8 16h5",
    blocks: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    calendar: "M4 5h16v15H4zM4 10h16M8 3v4M16 3v4",
    estate: "M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6",
    message: "M4 5h16v12H8l-4 4z",
    live: "M12 12m-2 0a2 2 0 104 0a2 2 0 10-4 0M5.6 5.6a9 9 0 000 12.8M18.4 5.6a9 9 0 010 12.8",
    arrow: "M5 12h14M13 6l6 6-6 6",
    bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
    send: "M22 2L11 13M22 2l-7 20-4-9-9-4z",
    logout: "M9 4H4v16h5M15 8l4 4-4 4M19 12H9",
    check: "M4 12l5 5L20 6",
    plus: "M12 5v14M5 12h14",
    search: "M10 4a6 6 0 100 12 6 6 0 000-12zM15 15l5 5",
    link: "M10 13a5 5 0 007 0l2-2a5 5 0 00-7-7l-1 1M14 11a5 5 0 00-7 0l-2 2a5 5 0 007 7l1-1",
    refresh: "M20 11A8 8 0 106 6L4 8M4 4v4h4M4 13a8 8 0 0014 5l2-2M20 20v-4h-4",
    hash: "M6 3l-2 18M16 3l-2 18M4 9h16M3 15h16",
    globe: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
    dot: "M12 12a1 1 0 100 .01",
    close: "M6 6l12 12M18 6L6 18",
    lock: "M6 11h12v9H6zM9 11V8a3 3 0 016 0v3",
    coin: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v10M9 9h4.5a2 2 0 010 4H9h5",
  };

  $: d = paths[name] || paths.dot;
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.5"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={d} />
</svg>
