<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { getEstate } from "$lib/api";
  import { prettyDay, shortHex } from "$lib/format";

  let estate: any = null;
  let loading = true;
  let failed = "";

  onMount(async () => {
    try {
      const res = await getEstate();
      estate = res.estate;
    } catch (e: any) {
      failed = e?.message || "Could not open the estate.";
    } finally {
      loading = false;
    }
  });
</script>

<div class="page page--wide">
  <div class="page-head">
    <div>
      <div class="eyebrow"><span class="pulse-dot pulse-dot--violet"></span> the campus directory, made physical</div>
      <h1 class="page-title">The estate.<br /><em>Houses &amp; rooms.</em></h1>
    </div>
    {#if estate}
      <div class="head-stats">
        <div class="head-stat"><small>houses</small><b>{estate.houses?.length ?? 0}</b></div>
        <div class="head-stat"><small>foundations</small><b class="violet-text">{estate.foundations?.length ?? 0}</b></div>
        <div class="head-stat"><small>venues</small><b class="accent">{estate.venues?.length ?? 0}</b></div>
        <div class="head-stat"><small>disputes</small><b>{estate.active_disputes ?? 0}</b></div>
      </div>
    {/if}
  </div>

  {#if loading}
    <div class="panel" style="margin-top: 30px; padding: 44px; text-align: center;"><span class="mono faint">walking the grounds…</span></div>
  {:else if failed}
    <div class="panel empty-panel" style="margin-top: 30px;">
      <div class="empty-orb"><i></i></div>
      <h2 class="h3" style="margin-top: 12px;">The gate is closed.</h2>
      <div class="eyebrow" style="margin-top: 8px;">{failed}</div>
    </div>
  {:else if estate}
    {#if estate.houses?.length}
      <div class="house-grid">
        {#each estate.houses as house}
          <section class="panel edge house">
            <div class="house-top">
              <b>{house.name}</b>
              <span>{house.event_count} signals</span>
            </div>
            <div class="rooms">
              {#each house.departments as dept}
                <span class="room" class:lit={dept.event_count > 0}>{#if dept.event_count > 0}<i></i>{/if}{dept.name} · {dept.years}y</span>
              {/each}
              {#if house.departments.length === 0}
                <span class="room">empty rooms</span>
              {/if}
            </div>
          </section>
        {/each}
      </div>
    {:else}
      <div class="panel empty-panel" style="margin-top: 30px;">
        <div class="empty-orb"><i></i></div>
        <h2 class="h2" style="margin-top: 14px;">No verified houses yet.</h2>
        <div class="eyebrow" style="margin-top: 8px;">Houses form when departments get signal.</div>
        <div class="empty-actions">
          <a class="btn" href="/app/board">Post a move</a>
          <a class="btn ghost" href="/app/roadmap">Open road</a>
        </div>
      </div>
    {/if}

    {#if estate.foundations?.length}
      <section class="section" style="margin-top: 34px; padding-top: 26px;">
        <div class="eyebrow">foundations</div>
        <div class="alias-bar">
          {#each estate.foundations as f}
            <span>{f.name} <span class="faint">· {f.department_count} rooms</span></span>
          {/each}
        </div>
      </section>
    {/if}

    {#if estate.venues?.length}
      <section class="section" style="margin-top: 34px; padding-top: 26px;">
        <div class="section-head">
          <div>
            <div class="eyebrow">venues</div>
            <h2 class="h2">Places on the grounds.</h2>
          </div>
          <span class="mono tiny faint">{estate.venues.length} mapped</span>
        </div>
        <div class="venue-cloud">
          {#each estate.venues as v}
            <span class="chip" class:cyan={v.status === "verified"} class:violet={v.status !== "verified"}>{v.name}<span class="faint">· {v.kind}</span></span>
          {/each}
        </div>
      </section>
    {/if}

    {#if estate.rulings?.length}
      <section class="section" style="margin-top: 34px; padding-top: 26px;">
        <div class="section-head">
          <div>
            <div class="eyebrow">creator log</div>
            <h2 class="h2">Signed rulings.</h2>
          </div>
          <span class="mono tiny faint">anonymous by design · powers bind to the action</span>
        </div>
        <div class="stack sm" style="margin-top: 20px;">
          {#each estate.rulings as r}
            <div class="receipt-row" style="border-top-color: var(--wire-soft);">
              <span class="faint">{prettyDay(r.created_at)}</span>
              <span><b class="accent">{r.action}</b> · {r.target_type} <span class="dim">{r.target_label}</span>{#if r.note}<span class="faint"> — {r.note}</span>{/if}</span>
              <span class="mono tiny faint" title={r.seal}>{shortHex(r.seal, 8, 6)}</span>
            </div>
          {/each}
        </div>
      </section>
    {/if}
  {/if}
</div>
