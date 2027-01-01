<script module lang="ts">
  // One shared, irregular wax-seal edge used at every size (32px icon → hero).
  const BLOB =
    "M 32.00 4.70 C 34.50 4.84, 36.89 6.18, 39.38 6.86 C 41.87 7.54, 44.79 7.51, 46.92 8.78 C 49.05 10.06, 50.71 12.45, 52.18 14.52 C 53.65 16.58, 54.62 18.89, 55.74 21.16 C 56.87 23.43, 58.52 25.70, 58.92 28.13 C 59.32 30.56, 58.45 33.21, 58.13 35.76 C 57.81 38.31, 58.12 41.23, 57.01 43.42 C 55.91 45.61, 53.24 47.03, 51.50 48.90 C 49.75 50.76, 48.49 53.02, 46.54 54.63 C 44.59 56.24, 42.23 57.97, 39.80 58.58 C 37.38 59.19, 34.57 58.40, 32.00 58.30 C 29.43 58.20, 26.75 58.67, 24.37 58.00 C 21.98 57.33, 19.85 55.64, 17.67 54.29 C 15.49 52.95, 12.85 51.86, 11.29 49.94 C 9.74 48.03, 9.35 45.15, 8.35 42.80 C 7.35 40.45, 5.72 38.27, 5.27 35.84 C 4.83 33.41, 5.39 30.76, 5.67 28.21 C 5.96 25.67, 5.90 22.80, 6.99 20.58 C 8.07 18.35, 10.45 16.70, 12.20 14.84 C 13.95 12.99, 15.48 10.93, 17.51 9.45 C 19.54 7.98, 21.95 6.79, 24.37 6.00 C 26.78 5.21, 29.50 4.56, 32.00 4.70 Z";
  let seq = 0;
</script>

<script lang="ts">
  // The face of PHYSI: a glowing ion held inside a wax-seal ring.
  export let size = 64;
  export let label = "PHYSI seal — a glowing ion held inside a wax-seal ring";
  export let glow = true;

  const uid = `seal-${++seq}`;
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 64 64"
  class="seal-svg"
  role="img"
  aria-label={label}
  style={glow ? `--seal-size: ${size}px` : undefined}
>
  <defs>
    <radialGradient id={`${uid}-wax`} cx="34%" cy="26%" r="82%">
      <stop offset="0%" stop-color="#ffe7b8" />
      <stop offset="46%" stop-color="#ffb454" />
      <stop offset="100%" stop-color="#a85f1e" />
    </radialGradient>
    <radialGradient id={`${uid}-ion`} cx="38%" cy="34%" r="72%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="42%" stop-color="#8ff6ff" />
      <stop offset="100%" stop-color="#1cc8f2" />
    </radialGradient>
    <radialGradient id={`${uid}-halo`} cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#2ee6ff" stop-opacity="0.55" />
      <stop offset="100%" stop-color="#2ee6ff" stop-opacity="0" />
    </radialGradient>
  </defs>

  {#if glow}
    <circle cx="32" cy="32" r="31" fill={`url(#${uid}-halo)`} />
  {/if}
  <path d={BLOB} fill={`url(#${uid}-wax)`} stroke="#ffe9c4" stroke-width="0.7" stroke-linejoin="round" />
  <circle cx="32" cy="32" r="21" fill="#07101c" stroke="#ffd28a" stroke-width="1.5" />
  <circle cx="32" cy="32" r="17.2" fill="none" stroke="#ffb454" stroke-width="0.7" stroke-opacity="0.55" />
  <circle cx="32" cy="32" r="12.5" fill={`url(#${uid}-halo)`} />
  <circle cx="32" cy="32" r="6.4" fill={`url(#${uid}-ion)`} stroke="#d9fdff" stroke-width="0.5" />
  <circle cx="30.1" cy="30.1" r="1.6" fill="#ffffff" fill-opacity="0.85" />
</svg>

<style>
  .seal-svg {
    display: block;
    flex: none;
    overflow: visible;
  }
</style>
