<script lang="ts">
  import { BUILDINGS } from "$lib/campus";

  export let onPosted: (() => void) | undefined = undefined;
  export let variant: "road" | "board" = "road";

  const HALLS = BUILDINGS.slice(0, 6);
  const TIMES = ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00"];

  let open = false;
  let step: 1 | 2 | 3 = 1;
  let hall: string | null = null;
  let period: string | null = null;
  let course = "";
  let msg = "";
  let busy = false;

  function getCreds(): { uid: string | null; token: string } {
    try {
      const raw = localStorage.getItem("physi_profile");
      const p = raw ? JSON.parse(raw) : null;
      const uid = p?.id || null;
      const token = localStorage.getItem("physi_session") || "";
      return { uid, token };
    } catch {
      return { uid: null, token: "" };
    }
  }

  function todayISO(): string {
    return new Date().toISOString().slice(0, 10);
  }

  function reset() {
    step = 1;
    hall = null;
    period = null;
    course = "";
    msg = "";
    busy = false;
  }

  function close() {
    open = false;
    msg = "";
  }

  function pickHall(code: string) {
    hall = code;
    step = 2;
    msg = "";
  }
  function pickPeriod(p: string) {
    period = p;
    step = 3;
    msg = "";
  }

  async function submit() {
    const { uid, token } = getCreds();
    if (!uid) {
      msg = "Create a handle on Profile first.";
      return;
    }
    if (!hall || !period) {
      msg = "Pick a hall and time first.";
      return;
    }
    if (!course.trim()) {
      msg = "Add the course next — what moved?";
      return;
    }
    const payload = {
      title: course.trim().slice(0, 200),
      venue: hall.trim().slice(0, 200),
      event_date: todayISO(),
      event_time: period,
      scope_type: "general",
      created_by: uid,
      token: token || undefined,
      _mine: true,
    };

    busy = true;
    msg = "Posting…";
    try {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (token) headers["authorization"] = `Bearer ${token}`;
      const r = await fetch("/api/timetable", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) {
        if (j.code === "NO_TOKEN") {
          msg = "Unlock your wallet on Profile — we need your session to post.";
          return;
        }
        throw new Error(j.message || "Post failed.");
      }
      if (j.duplicate) {
        msg = "That notice already exists.";
        return;
      }
      const mine = j.mining || null;
      msg = mine
        ? `Posted — awaiting votes (server ticket via ${mine.via || "auto"}, round ${mine.round || "—"}).`
        : "Posted — awaiting votes.";
      course = "";
      onPosted?.();
      setTimeout(() => {
        open = false;
        reset();
      }, 700);
    } catch (e) {
      msg = e instanceof Error ? e.message : "Post failed.";
    } finally {
      busy = false;
    }
  }

  $: pct = step === 1 ? 33 : step === 2 ? 66 : 100;
  $: hint = step === 1 ? "Which hall moved?" : step === 2 ? "When?" : "What course?";
</script>

{#if !open}
  <button
    onclick={() => {
      open = true;
      reset();
    }}
    class={`ion-btn min-h-[44px] ${variant === "board" ? "w-full" : ""}`}
  >
    {variant === "board" ? "Post a slip" : "+ Post"}
  </button>
{:else}
  <div class="border border-ion-primary/40 bg-void-lattice/80 p-4">
    <div class="flex items-center justify-between gap-2">
      <p class="font-mono text-[10px] tracking-[0.06em] text-plasma/50">{step}/3 · {hint}</p>
      <button
        onclick={close}
        aria-label="Close"
        class="border border-wire px-2 py-1 font-mono text-[10px] text-plasma/50 transition-colors hover:border-ion-primary/40 hover:text-plasma"
      >
        ✕
      </button>
    </div>
    <div class="mt-2 h-1 overflow-hidden bg-wire">
      <div class="h-full bg-ion-primary transition-all duration-300" style={`width: ${pct}%`} aria-hidden="true"></div>
    </div>

    {#if step === 1}
      <div class="mt-3">
        <p class="font-display text-[15px] leading-tight text-plasma">Which hall moved?</p>
        <p class="mt-1 font-mono text-[11px] text-plasma/45">Tap one — prompt is the interface.</p>
        <div class="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {#each HALLS as b (b.id)}
            <button
              onclick={() => pickHall(b.code)}
              aria-pressed={hall === b.code}
              class={`border px-2 py-3 text-center transition ${
                hall === b.code
                  ? "border-ion-primary bg-ion-primary/15 text-ion-primary"
                  : "border-wire bg-void hover:border-ion-primary/40 hover:bg-ion-primary/5"
              }`}
            >
              <span class="block text-[16px]" aria-hidden="true">{b.icon}</span>
              <span class="mt-1 block font-mono text-[11px] text-plasma">{b.code}</span>
              <span class="block font-mono text-[9px] leading-none text-plasma/45">{b.label}</span>
            </button>
          {/each}
        </div>
      </div>
    {:else if step === 2}
      <div class="mt-3">
        <div class="flex items-center gap-2">
          <span class="border border-ion-primary/40 bg-ion-primary/5 px-2 py-0.5 font-mono text-[11px] text-ion-primary">
            {hall} ✓
          </span>
          <button onclick={() => (step = 1)} class="font-mono text-[11px] text-plasma/50 hover:text-plasma">← back</button>
        </div>
        <p class="mt-3 font-display text-[15px] leading-tight text-plasma">When?</p>
        <p class="mt-1 font-mono text-[11px] text-plasma/45">Pick the period — one tap.</p>
        <div class="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {#each TIMES as t (t)}
            <button
              onclick={() => pickPeriod(t)}
              aria-pressed={period === t}
              class={`border px-3 py-3 font-mono text-sm tabular-nums transition ${
                period === t
                  ? "border-ion-primary bg-ion-primary/15 text-ion-primary"
                  : "border-wire bg-void text-plasma/80 hover:border-ion-primary/40 hover:bg-ion-primary/5"
              }`}
            >
              {t}
            </button>
          {/each}
        </div>
      </div>
    {:else}
      <div class="mt-3">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="border border-ion-primary/40 bg-ion-primary/5 px-2 py-0.5 font-mono text-[11px] text-ion-primary">
            {hall} ✓
          </span>
          <span class="border border-ion-primary/40 bg-ion-primary/5 px-2 py-0.5 font-mono text-[11px] text-ion-primary">
            {period} ✓
          </span>
          <button onclick={() => (step = 2)} class="font-mono text-[11px] text-plasma/50 hover:text-plasma">← back</button>
        </div>
        <p class="mt-3 font-display text-[15px] leading-tight text-plasma">What course?</p>
        <p class="mt-1 font-mono text-[11px] text-plasma/45">One field only — then confirm.</p>
        <input
          bind:value={course}
          onkeydown={(e) => {
            if (e.key === "Enter" && !busy && course.trim()) submit();
          }}
          placeholder="e.g. Physiology lecture — Hall B → Hall C"
          class="ion-input mt-3 w-full"
          maxlength="200"
        />
        <div class="mt-2 flex items-center justify-between gap-2 font-mono text-[10px] text-plasma/40">
          <span>{course.trim().length}/200</span>
          <span>Posts to the feed · awaits votes</span>
        </div>
        <div class="mt-3 flex items-center gap-2">
          <button onclick={submit} disabled={busy || !course.trim()} class="ion-btn min-h-[44px]">
            {busy ? "Pinning…" : "Confirm & pin"}
          </button>
          <button onclick={close} class="px-2 font-mono text-[11px] text-plasma/50 hover:text-plasma">Cancel</button>
        </div>
      </div>
    {/if}

    <div class="mt-4 flex items-center justify-center gap-1.5" aria-hidden="true">
      {#each [1, 2, 3] as n (n)}
        <span
          class={`h-1 transition-all ${step === n ? "w-6 bg-ion-primary" : n < step ? "w-3 bg-ion-primary/40" : "w-3 bg-wire"}`}
        ></span>
      {/each}
    </div>

    {#if msg}
      <p class="mt-3 border border-wire bg-void px-3 py-2 font-mono text-[11px] leading-relaxed text-plasma/60" role="status" aria-live="polite">
        {msg}
      </p>
    {/if}
  </div>
{/if}
