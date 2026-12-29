"use client";
import { useEffect, useState } from "react";

export default function MessagesPage({ searchParams }: { searchParams?: { with?: string } }) {
  const [me, setMe] = useState("");
  const [peer, setPeer] = useState(searchParams?.with || "");
  const [draft, setDraft] = useState("");
  const [msgs, setMsgs] = useState<any[]>([]);
  const [note, setNote] = useState("");

  async function authed(userId: string) {
    return localStorage.getItem("physi_session") || "";
  }

  async function load() {
    try {
      const raw = localStorage.getItem("physi_profile");
      const id = raw ? JSON.parse(raw)?.id : "";
      if (!id || !peer) return;
      setMe(id);
      const token = await authed(id);
      if (!token) return;
      const r = await fetch(`/api/dm?user_id=${encodeURIComponent(id)}&with=${encodeURIComponent(peer)}`, {
        headers: { authorization: `Bearer ${token}` },
      }).then((x) => x.json());
      if (r.ok) setMsgs(r.messages);
    } catch {}
  }

  useEffect(() => {
    load();
    const iv = setInterval(load, 5000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peer]);

  async function send() {
    if (!draft.trim() || !me || !peer) return;
    setNote("Sending…");
    try {
      const token = await authed(me);
      const r = await fetch("/api/dm", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ from_user_id: me, to: peer, body: draft }),
      }).then((x) => x.json());
      if (r.ok) {
        setDraft("");
        setNote("");
        load();
      } else {
        setNote(r.message || "Could not send.");
      }
    } catch {
      setNote("Network error.");
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-6 pb-24">
      <p className="kicker text-ion-primary">Direct line</p>
      <h1 className="mt-1 font-display text-4xl leading-none tracking-tight text-plasma sm:text-5xl">
        Messages<span className="text-ion-secondary">.</span>
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-plasma/60">
        Private line. Only the two wallets in a chat can read it.
      </p>

      <label className="mt-6 block font-mono text-[10px] tracking-[0.08em] text-plasma/40">
        Chat with
      </label>
      <input
        value={peer}
        onChange={(e) => setPeer(e.target.value)}
        placeholder="their handle or wallet id"
        className="ion-input mt-1 w-full"
      />

      <div className="mt-4 flex min-h-[280px] flex-col gap-3 border border-wire bg-void-lattice/50 p-4">
        {msgs.length === 0 && (
          <p className="m-auto py-10 text-center font-mono text-[11px] tracking-[0.06em] text-plasma/40">
            No messages yet — say hello.
          </p>
        )}
        {msgs.map((m) => (
          <div
            key={m.id}
            className={`max-w-[85%] border px-3.5 py-2.5 text-sm leading-relaxed ${
              m.from_user === me
                ? "ml-auto border-ion-primary/40 bg-ion-primary/10 text-plasma"
                : "border-wire bg-void-lattice text-plasma/85"
            }`}
          >
            <p>{m.body}</p>
            <p className="mt-1 font-mono text-[10px] text-plasma/40">
              {String(m.created_at).slice(11, 16)}
              {m.from_user === me ? (m.read ? " · read" : " · sent") : ""}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Write…"
          maxLength={500}
          className="ion-input flex-1"
        />
        <button onClick={send} className="ion-btn ion-btn--secondary shrink-0 min-h-[44px]">
          Send
        </button>
      </div>
      {note && <p className="mt-2 font-mono text-[11px] text-plasma/40">{note}</p>}
    </div>
  );
}
