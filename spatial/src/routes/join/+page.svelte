<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/stores";
  import Icon from "$lib/components/Icon.svelte";
  import { LEVELS } from "$lib/campus";
  import { createProfile, createSession } from "$lib/api";
  import { saveProfile, saveToken } from "$lib/session";
  import { handleProblem } from "$lib/format";

  let full_name = "";
  let nickname = "";
  let programme = "";
  let level = LEVELS[0];
  let password = "";
  let busy = false;
  let msg = "";
  let msgKind: "good" | "error" | "" = "";

  $: ref = $page.url.searchParams.get("ref") || "";
  $: handleErr = nickname ? handleProblem(nickname) : null;

  function normaliseHandle() {
    nickname = nickname.toLowerCase().replace(/[^a-z0-9_]/g, "");
  }

  async function join() {
    msg = "";
    msgKind = "";
    normaliseHandle();
    const problem = handleProblem(nickname);
    if (problem) {
      msg = problem;
      msgKind = "error";
      return;
    }
    if (!full_name.trim()) {
      msg = "Add your full name.";
      msgKind = "error";
      return;
    }
    if (!programme.trim()) {
      msg = "Add your programme.";
      msgKind = "error";
      return;
    }
    if (!password || password.length < 8 || password.length > 128) {
      msg = "Password must be 8–128 characters.";
      msgKind = "error";
      return;
    }
    busy = true;
    try {
      const payload: Record<string, any> = {
        full_name: full_name.trim(),
        nickname,
        programme: programme.trim(),
        level,
      };
      if (ref) payload.invited_by = ref;
      let created: any;
      try {
        created = await createProfile(payload);
      } catch (e: any) {
        if (e?.code === "BAD_REF") {
          delete payload.invited_by;
          created = await createProfile(payload);
        } else {
          throw e;
        }
      }
      const user = created.user;
      saveProfile({ ...user, mining_balance: user.mining_balance ?? "0" });
      try {
        const session = await createSession({ user_id: user.id, password, enroll: true });
        saveToken(session.token);
        await goto("/app/profile");
      } catch {
        // Wallet exists; Profile lets the owner set a password.
        await goto("/app/profile");
      }
    } catch (e: any) {
      if (e?.code === "HANDLE_TAKEN") msg = "That handle is taken — try another.";
      else if (e?.code === "BAD_HANDLE") msg = "Handle must be lowercase a-z0-9_ with '_' and a digit (e.g. alex_02).";
      else msg = e?.message || "Could not create the wallet.";
      msgKind = "error";
    } finally {
      busy = false;
    }
  }
</script>

<div class="join-wrap">
  <div class="eyebrow"><span class="pulse-dot"></span> {ref ? "invited to PHYSI" : "new wallet"}</div>
  <h1 class="page-title" style="margin-top: 14px; font-size: clamp(2.6rem, 9vw, 4.4rem);">Join the<br /><em>campus signal.</em></h1>

  <form class="panel edge join-panel" on:submit|preventDefault={join}>
    <div>
      <label class="field-label" for="fullname">full name</label>
      <input id="fullname" class="input" bind:value={full_name} placeholder="Ada Obi" maxlength="120" autocomplete="name" />
    </div>

    <div>
      <label class="field-label" for="nickname">handle</label>
      <input id="nickname" class="input" bind:value={nickname} on:input={normaliseHandle} placeholder="ada_07" maxlength="32" autocomplete="username" spellcheck="false" />
      {#if nickname}
        <div class="tiny" style={`margin-top: 6px; color: ${handleErr ? "var(--violet-soft)" : "rgba(0,240,255,0.8)"};`}>
          {handleErr || `@${nickname} is yours`}
        </div>
      {:else}
        <div class="tiny faint" style="margin-top: 6px;">lowercase · underscore · a digit</div>
      {/if}
    </div>

    <div class="field-row">
      <div style="flex: 1 1 190px;">
        <label class="field-label" for="programme">programme</label>
        <input id="programme" class="input" bind:value={programme} placeholder="Medicine & Surgery" maxlength="80" />
      </div>
      <div style="flex: 1 1 110px;">
        <label class="field-label" for="level">level</label>
        <select id="level" class="select" bind:value={level}>
          {#each LEVELS as l}<option value={l}>{l}</option>{/each}
        </select>
      </div>
    </div>

    <div>
      <label class="field-label" for="password">password</label>
      <input id="password" class="input" type="password" bind:value={password} placeholder="8+ characters · one-time set" autocomplete="new-password" maxlength="128" />
      <div class="tiny faint" style="margin-top: 6px;">One password. Stored hashed. Locked after this step.</div>
    </div>

    <button class="btn wide" type="submit" disabled={busy}>
      {#if busy}creating wallet…{:else}<Icon name="arrow" size={15} /> Create wallet{/if}
    </button>

    {#if msg}<div class="notice" class:good={msgKind === "good"} class:error={msgKind === "error"}>{msg}</div>{/if}

    <div class="tiny faint" style="text-align: center;">$PHY is an experimental campus credit · no cash-out · advisory only</div>
    <div class="tiny faint" style="text-align: center;">already have a wallet? <a href="/app/profile" style="color: var(--cyan);">find it on Profile</a></div>
  </form>
</div>
