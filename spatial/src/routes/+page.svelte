<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { getStats } from "$lib/api";

  let stats = { users: 0, events: 0, verifications: 0, mined: 0 };
  let online = true;

  onMount(async () => {
    try {
      const s = await getStats();
      stats = { users: Number(s.users || 0), events: Number(s.events || 0), verifications: Number(s.verifications || 0), mined: Number(s.mined || 0) };
    } catch {
      online = false;
    }
  });

  const doors = [
    { href: "/app", num: "01", glyph: "◉", name: "Feed", sub: "live signal" },
    { href: "/app/roadmap", num: "02", glyph: "◇", name: "Road", sub: "8 halls" },
    { href: "/app/mining", num: "03", glyph: "△", name: "Mine", sub: "next block" },
    { href: "/app/profile", num: "04", glyph: "▣", name: "You", sub: "wallet" },
  ];
</script>

<div class="home">
  <section class="hero">
    <div class="hero-copy">
      <div class="eyebrow"><span class="pulse-dot"></span> student-powered campus signal</div>
      <h1 class="hero-title">Campus<br /><span>moves</span><br />in 4D.</h1>
      <div class="hero-actions">
        <a class="btn" href="/app"><Icon name="arrow" size={15} /> Enter feed</a>
        <a class="btn ghost" href="/join"><Icon name="user" size={15} /> Join</a>
      </div>
      <div class="hero-stats">
        <div><b>{stats.users}</b><span>wallets</span></div>
        <div><b>{stats.events}</b><span>signals</span></div>
        <div><b>{stats.mined}</b><span>blocks mined</span></div>
        <div><b>{online ? "●" : "○"}</b><span>{online ? "network live" : "offline preview"}</span></div>
      </div>
    </div>

    <div class="hero-visual">
      <div class="orbital">
        <svg viewBox="0 0 640 640" role="img" aria-label="Orbital campus lattice">
          <defs>
            <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#00f0ff" stop-opacity="0.55" />
              <stop offset="45%" stop-color="#00f0ff" stop-opacity="0.12" />
              <stop offset="100%" stop-color="#00f0ff" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="ringA" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#00f0ff" stop-opacity="0.8" />
              <stop offset="55%" stop-color="#00f0ff" stop-opacity="0.05" />
              <stop offset="100%" stop-color="#7000ff" stop-opacity="0.55" />
            </linearGradient>
            <linearGradient id="ringB" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#7000ff" stop-opacity="0.7" />
              <stop offset="100%" stop-color="#00f0ff" stop-opacity="0.25" />
            </linearGradient>
          </defs>

          <circle cx="320" cy="320" r="220" fill="url(#coreGlow)" class="orbit-breathe" />

          <g class="orbit-spin">
            <circle cx="320" cy="320" r="268" fill="none" stroke="url(#ringA)" stroke-width="1" stroke-dasharray="2 10" />
            <circle cx="320" cy="320" r="214" fill="none" stroke="url(#ringA)" stroke-width="1.2" />
            <circle cx="458" cy="144" r="5" fill="#00f0ff" />
            <circle cx="458" cy="144" r="11" fill="none" stroke="#00f0ff" stroke-opacity="0.35" />
            <circle cx="106" cy="410" r="3" fill="#b794ff" />
            <circle cx="320" cy="52" r="2.5" fill="#00f0ff" />
            <circle cx="320" cy="588" r="2.5" fill="#b794ff" />
            <path d="M320 52 L458 144 L508 320 L410 508 L320 588" fill="none" stroke="#00f0ff" stroke-opacity="0.14" />
          </g>

          <g class="orbit-spin rev">
            <ellipse cx="320" cy="320" rx="300" ry="118" transform="rotate(-28 320 320)" fill="none" stroke="url(#ringB)" stroke-width="1.1" />
            <ellipse cx="320" cy="320" rx="300" ry="118" transform="rotate(34 320 320)" fill="none" stroke="#b794ff" stroke-opacity="0.22" stroke-width="0.8" stroke-dasharray="5 9" />
            <circle cx="94" cy="238" r="4" fill="#00f0ff" class="orbit-blink" />
            <circle cx="548" cy="402" r="4" fill="#b794ff" />
          </g>

          <g>
            <path d="M320 166 L446 246 L446 394 L320 474 L194 394 L194 246 Z" fill="none" stroke="#00f0ff" stroke-opacity="0.28" />
            <path d="M320 166 L320 320 L446 394 M320 320 L194 394 M194 246 L320 320 L446 246" fill="none" stroke="#00f0ff" stroke-opacity="0.13" />
            <circle cx="320" cy="320" r="42" fill="#020408" stroke="#00f0ff" stroke-opacity="0.85" />
            <circle cx="320" cy="320" r="34" fill="none" stroke="#00f0ff" stroke-opacity="0.2" />
            <text x="320" y="327" text-anchor="middle" fill="#00f0ff" font-family="Space Mono, monospace" font-size="19" font-weight="700" letter-spacing="2">P</text>
            <circle cx="320" cy="166" r="3.5" fill="#00f0ff" />
            <circle cx="446" cy="246" r="3" fill="#00f0ff" />
            <circle cx="446" cy="394" r="3" fill="#b794ff" />
            <circle cx="320" cy="474" r="3" fill="#b794ff" />
            <circle cx="194" cy="394" r="3" fill="#00f0ff" />
            <circle cx="194" cy="246" r="3" fill="#00f0ff" />
          </g>
        </svg>
      </div>
      <div class="orbit-tag">
        <span>PHYSI <b>4.0</b></span><i></i><span>WGSL spatial</span><i></i><span>advisory</span>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <div>
        <div class="eyebrow">four doors</div>
        <h2 class="h2">One campus.<br />Four coordinates.</h2>
      </div>
      <a class="btn link" href="/app">Open the feed →</a>
    </div>
    <div class="door-grid" style="margin-top: 28px;">
      {#each doors as door}
        <a class="door" href={door.href}>
          <div class="door-glow"></div>
          <div class="door-num">{door.num}</div>
          <div class="door-glyph">{door.glyph}</div>
          <div class="door-name">{door.name}</div>
          <div class="door-sub">{door.sub}</div>
        </a>
      {/each}
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <div>
        <div class="eyebrow">the loop</div>
        <h2 class="h2">Signal → vote → block.</h2>
      </div>
      <a class="btn link" href="/app/rounds">Inspect the chain →</a>
    </div>
    <div class="moves" style="margin-top: 30px;">
      <div class="moves-line"></div>
      <div class="move">
        <div class="move-num cyan">01</div>
        <div>
          <div class="move-name">Post a timetable change</div>
          <div class="move-tick">one slot · duplicate-safe</div>
        </div>
        <Icon name="send" size={16} />
      </div>
      <div class="move">
        <div class="move-num plasma">02</div>
        <div>
          <div class="move-name">Vote YES or NO</div>
          <div class="move-tick">weighted quorum · eight points</div>
        </div>
        <Icon name="check" size={16} />
      </div>
      <div class="move">
        <div class="move-num violet">03</div>
        <div>
          <div class="move-name">Mine the next lattice</div>
          <div class="move-tick">one winner · one $PHY</div>
        </div>
        <Icon name="bolt" size={16} />
      </div>
    </div>
  </section>
</div>
