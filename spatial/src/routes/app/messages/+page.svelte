<script lang="ts">
  import { onMount, tick } from "svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { api, getMessages, getProfileById, postMessage } from "$lib/api";
  import { profile, saveProfile, token } from "$lib/session";
  import { relTime } from "$lib/format";

  let peer = "";
  let activePeer = "";
  let messages: any[] = [];
  let draft = "";
  let busy = false;
  let opening = false;
  let msg = "";
  let msgKind: "good" | "error" | "" = "";
  let chatBody: HTMLDivElement;
  let poll: ReturnType<typeof setInterval> | undefined;

  async function recoverProfile() {
    if (!$token || $profile?.id) return;
    try {
      const s = await api<any>("/api/auth/session", { headers: { authorization: `Bearer ${$token}` } });
      if (s?.user_id) {
        const res = await getProfileById(s.user_id);
        saveProfile(res.user);
      }
    } catch {}
  }

  async function loadThread(showBusy = false) {
    if (!$profile?.id || !$token || !activePeer) return;
    if (showBusy) opening = true;
    try {
      const res = await getMessages($profile.id, activePeer, $token);
      messages = res.messages || [];
      await tick();
      if (chatBody) chatBody.scrollTop = chatBody.scrollHeight;
    } catch (e: any) {
      if (showBusy) {
        msg = e?.status === 404 ? "No wallet with that handle." : e?.message || "Could not open thread.";
        msgKind = "error";
      }
    } finally {
      opening = false;
    }
  }

  async function openThread() {
    msg = "";
    msgKind = "";
    const target = peer.trim().toLowerCase();
    if (!target) return;
    activePeer = target;
    messages = [];
    await loadThread(true);
  }

  async function send() {
    if (!$profile?.id || !$token || !activePeer) return;
    const body = draft.trim();
    if (!body) return;
    busy = true;
    msg = "";
    try {
      await postMessage({ from_user_id: $profile.id, to: activePeer, body }, $token);
      draft = "";
      await loadThread();
    } catch (e: any) {
      msg = e?.message || "Message not sent.";
      msgKind = "error";
    } finally {
      busy = false;
    }
  }

  onMount(() => {
    void recoverProfile();
    poll = setInterval(() => {
      if (activePeer && $token && !busy) void loadThread();
    }, 6000);
    return () => {
      if (poll) clearInterval(poll);
    };
  });
</script>

<div class="page page--mid">
  <div class="page-head">
    <div>
      <div class="eyebrow"><span class="pulse-dot pulse-dot--violet"></span> peer direct messages</div>
      <h1 class="page-title">Quiet<br /><em>channel.</em></h1>
    </div>
    {#if activePeer}
      <div class="chip cyan"><span class="pulse-dot"></span> @{activePeer}</div>
    {/if}
  </div>

  {#if !$token || !$profile?.id}
    <div class="panel edge empty-panel">
      <div class="empty-orb"><i></i></div>
      <h2 class="h2" style="margin-top: 14px;">Unlock to talk.</h2>
      <div class="eyebrow" style="margin-top: 8px;">messages need a live wallet session</div>
      <div class="empty-actions">
        <a class="btn" href="/app/profile"><Icon name="lock" size={14} /> Unlock on Profile</a>
        <a class="btn ghost" href="/join">Join</a>
      </div>
    </div>
  {:else}
    <div class="panel edge" style="margin-top: 26px; padding: 14px;">
      <div class="link-row">
        <input class="input" bind:value={peer} placeholder="handle · e.g. sam_07" aria-label="Wallet handle" on:keydown={(e) => e.key === "Enter" && openThread()} />
        <button class="btn small" on:click={openThread} disabled={opening}>
          {#if opening}opening…{:else}<Icon name="search" size={13} /> Open{/if}
        </button>
      </div>
    </div>

    <section class="panel edge chat">
      <div class="panel-head">
        <span>{activePeer ? `thread · @${activePeer}` : "no thread"}</span>
        <span class="tag">{messages.length} messages</span>
      </div>

      <div class="chat-body" bind:this={chatBody}>
        {#if !activePeer}
          <div class="chat-empty">
            <div class="chat-orb"></div>
            <span>Pick a handle to open a private thread.</span>
          </div>
        {:else if messages.length === 0}
          <div class="chat-empty">
            <div class="chat-orb"></div>
            <span>No messages with @{activePeer} yet.</span>
          </div>
        {:else}
          {#each messages as m (m.id)}
            <div class="bubble" class:mine={m.from_user === $profile.id}>
              {m.body}
              <small>{m.from_user === $profile.id ? "you" : `@${activePeer}`} · {relTime(m.created_at)}</small>
            </div>
          {/each}
        {/if}
      </div>

      <div class="chat-compose">
        <input
          class="input"
          bind:value={draft}
          placeholder={activePeer ? `message @${activePeer}` : "open a thread first"}
          disabled={!activePeer || busy}
          maxlength="500"
          on:keydown={(e) => e.key === "Enter" && send()}
        />
        <button class="btn small" on:click={send} disabled={!activePeer || busy || !draft.trim()}><Icon name="send" size={14} /></button>
      </div>
    </section>

    {#if msg}<div class="notice" class:good={msgKind === "good"} class:error={msgKind === "error"} style="margin-top: 12px;">{msg}</div>{/if}
  {/if}
</div>
