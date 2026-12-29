"use client";
import { useEffect, useState } from "react";
import { WireBox } from "@/components/ui-test/WireBox";
import { DataReadout } from "@/components/ui-test/DataReadout";
import { IonButton } from "@/components/ui-test/IonButton";

type Profile = {
  id: string;
  nickname: string;
  programme: string;
  level: string;
  mining_balance: string;
};

type InviteStats = {
  invite_count: number;
  rewarded_count: number;
  earned: string;
  invites: { id: string; nickname: string; created_at: string; rewarded: boolean }[];
};

export default function ProfilePage() {
  const [me, setMe] = useState<Profile | null>(null);
  const [genesis, setGenesis] = useState(false);
  const [form, setForm] = useState({ full_name: "", nickname: "", programme: "PHYS", level: "100L" });
  const [msg, setMsg] = useState("");

  const [invites, setInvites] = useState<InviteStats | null>(null);
  const [copied, setCopied] = useState(false);

  const [faucet, setFaucet] = useState<null | { votes: number; hoursLeft: number; eligible: boolean; drippedThisWeek: boolean; week: string }>(null);
  const [faucetLoading, setFaucetLoading] = useState(false);

  async function loadFaucet(id: string) {
    setFaucetLoading(true);
    try {
      const r = await fetch(`/api/faucet?user_id=${encodeURIComponent(id)}`, { cache: "no-store" }).then((x) => x.json());
      if (r.ok) setFaucet({ votes: r.votes, hoursLeft: r.hoursLeft, eligible: r.eligible, drippedThisWeek: r.drippedThisWeek, week: r.week });
      else setFaucet(null);
    } catch {
      setFaucet(null);
    } finally {
      setFaucetLoading(false);
    }
  }

  async function refresh(id: string) {
    try {
      const r = await fetch(`/api/profile?id=${encodeURIComponent(id)}`);
      const j = await r.json();
      if (j.ok) {
        setMe(j.user);
        setGenesis(j.rank === 1);
        if (j.invites) setInvites(j.invites);
        localStorage.setItem("physi_profile", JSON.stringify(j.user));
        loadFaucet(j.user.id);
      }
    } catch {}
  }

  useEffect(() => {
    try {
      const raw = localStorage.getItem("physi_profile");
      if (raw) {
        const p = JSON.parse(raw);
        setMe(p);
        refresh(p.id);
        loadHistory(p.id);
        loadFaucet(p.id);
      }
    } catch {}
  }, []);

  async function create() {
    setMsg("Creating…");
    try {
      const r = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const j = await r.json();
      if (j.ok) {
        setMe(j.user);
        localStorage.setItem("physi_profile", JSON.stringify(j.user));
        setMsg("Handle created!");
      } else {
        setMsg(j.message || "Failed.");
      }
    } catch {
      setMsg("Network error.");
    }
  }

  function signOut() {
    localStorage.removeItem("physi_profile");
    setMe(null);
  }

  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [sendMsg, setSendMsg] = useState("");
  const [history, setHistory] = useState<any[]>([]);
  const [password, setPassword] = useState("");
  const [loginMsg, setLoginMsg] = useState("");

  async function login() {
    if (!me || !password) return;
    setLoginMsg("Signing in…");
    try {
      const r = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: me.id, password }),
      }).then((x) => x.json());
      if (r.ok && r.token) {
        localStorage.setItem("physi_session", r.token);
        setLoginMsg("Signed in — wallet unlocked.");
        setPassword("");
      } else if (r.code === "NOT_ENROLLED") {
        setLoginMsg("No password yet — set one below to lock this wallet.");
      } else {
        setLoginMsg(r.message || "Sign-in failed.");
      }
    } catch {
      setLoginMsg("Network error.");
    }
  }

  async function enrollPw() {
    if (!me || !password) return;
    setLoginMsg("Locking wallet…");
    try {
      const r = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: me.id, password, enroll: true }),
      }).then((x) => x.json());
      if (r.ok && r.token) {
        localStorage.setItem("physi_session", r.token);
        setLoginMsg("Locked — only this password opens the wallet now.");
        setPassword("");
      } else {
        setLoginMsg(r.message || "Failed.");
      }
    } catch {
      setLoginMsg("Network error.");
    }
  }

  async function loadHistory(id: string) {
    try {
      const sess = localStorage.getItem("physi_session") || "";
      const r = await fetch(`/api/wallet/send?user_id=${encodeURIComponent(id)}`, {
        headers: sess ? { authorization: `Bearer ${sess}` } : {},
      }).then((x) => x.json());
      if (r.ok) setHistory(r.transfers.slice(0, 10));
    } catch {}
  }

  async function sendCoins() {
    setSendMsg("Sending…");
    try {
      const meRaw = localStorage.getItem("physi_profile");
      const myId = meRaw ? JSON.parse(meRaw)?.id : null;
      if (!myId) {
        setSendMsg("No wallet loaded.");
        return;
      }
      const target = await fetch(`/api/profile?nickname=${encodeURIComponent(to.trim().toLowerCase())}`).then((r) => r.json());
      if (!target.ok) {
        setSendMsg("Recipient not found — check the handle.");
        return;
      }
      const sess = localStorage.getItem("physi_session") || "";
      if (!sess) {
        setSendMsg("Locked — unlock your wallet above first.");
        return;
      }
      const r = await fetch("/api/wallet/send", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${sess}` },
        body: JSON.stringify({ from_user_id: myId, to_user_id: target.user.id, amount: Number(amount) }),
      });
      const j = await r.json();
      if (j.ok) {
        setSendMsg(`Sent ${amount} $PHY to @${target.user.nickname}`);
        setTo("");
        setAmount("");
        refresh(myId);
      } else {
        setSendMsg(j.message || "Send failed.");
      }
    } catch {
      setSendMsg("Network error.");
    }
  }

  const inviteLink = me ? (typeof window !== "undefined" ? `${window.location.origin}/join?ref=${me.id}` : `/join?ref=${me.id}`) : "";

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setSendMsg("Invite link copied — anyone opening it credits you on their first win.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setSendMsg(inviteLink);
    }
  }

  const faucetPct = faucet ? Math.min(100, Math.round((faucet.votes / 3) * 100)) : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-4">
      <p className="kicker text-ion-primary">Wallet</p>
      <h1 className="mt-1 font-display text-4xl leading-none tracking-tight text-plasma sm:text-5xl">
        Profile.
      </h1>

      <div className="mt-3 flex flex-wrap gap-2">
        <a href="/app" className="ion-btn min-h-[36px] px-3 text-[10px]">Feed</a>
        <a href="/app/messages" className="ion-btn ion-btn--secondary min-h-[36px] px-3 text-[10px]">Messages</a>
        <a href="/app/game" className="ion-btn ion-btn--secondary min-h-[36px] px-3 text-[10px]">Game</a>
        <a href="/app/admin" className="ion-btn ion-btn--secondary min-h-[36px] px-3 text-[10px]">Admin</a>
      </div>

      {!me ? (
        <WireBox label="Create handle" tag="New" glow="primary" className="mt-6 max-w-md p-0">
          <div className="space-y-2 p-5">
            <input
              value={form.nickname}
              onChange={(e) => setForm({ ...form, nickname: e.target.value })}
              placeholder="handle e.g. alex_02"
              className="ion-input w-full"
            />
            <input
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="full name (optional shown)"
              className="ion-input w-full"
            />
            <div className="flex gap-2">
              <select
                value={form.programme}
                onChange={(e) => setForm({ ...form, programme: e.target.value })}
                className="ion-input flex-1"
              >
                {["PHYS", "ANAT", "BIOCHEM", "MBBS", "PHARM", "NURS", "BMLS", "COMMED"].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
              <select
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}
                className="ion-input flex-1"
              >
                {["100L", "200L", "300L", "400L", "500L", "600L"].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </div>
            <IonButton onClick={create} className="w-full">Create handle</IonButton>
            {msg && <p className="font-mono text-[11px] text-plasma/50">{msg}</p>}
            <p className="font-mono text-[10px] text-plasma/30">lowercase, _ and a digit — e.g. alex_02</p>
          </div>
        </WireBox>
      ) : (
        <div className="mt-6 space-y-4">
          {/* Identity + balance hero */}
          <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            <WireBox label="Identity" tag={genesis ? "Genesis" : "Node"} glow="primary" className="p-0">
              <div className="p-5">
                <p className="font-display text-2xl leading-none tracking-tight text-plasma">@{me.nickname}</p>
                <p className="mt-2 font-mono text-[11px] tracking-wide text-plasma/50">
                  {me.programme} · {me.level}
                </p>
                {genesis && (
                  <p className="mt-3 inline-block border border-ion-secondary/40 bg-ion-secondary/10 px-2 py-1 font-mono text-[10px] text-ion-secondary">
                    ★ Genesis wallet — first on the chain
                  </p>
                )}
                <button onClick={signOut} className="mt-4 block font-mono text-[10px] text-plasma/40 underline hover:text-plasma/70">
                  Sign out
                </button>
              </div>
            </WireBox>

            <WireBox label="Balance" tag="Cap 10,000" glow="primary" className="p-0">
              <div className="flex h-full flex-col justify-center p-5">
                <DataReadout label="$PHY" value={Number(me.mining_balance).toFixed(2)} unit="$PHY" tone="primary" />
                <p className="mt-2 font-mono text-[10px] text-plasma/40">experimental campus credit · no cash value</p>
              </div>
            </WireBox>
          </div>

          {/* Faucet visual */}
          <WireBox label="Faucet" tag={faucet?.week ? `Week ${faucet.week}` : "1 $PHY / week"} className="p-0">
            <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <p className="text-sm leading-relaxed text-plasma/70">
                  Needs <span className="text-plasma">3 votes</span> + account older than <span className="text-plasma">24h</span> for the{" "}
                  <span className="text-plasma">1 $PHY/week</span> drip. One drip per ISO week, separate ledger from the lottery mint.
                </p>
                {faucetLoading ? (
                  <p className="mt-3 font-mono text-[11px] text-plasma/40">Checking faucet…</p>
                ) : faucet ? (
                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between font-mono text-[10px] text-plasma/50">
                      <span>{faucet.votes}/3 votes</span>
                      <span>{faucet.hoursLeft > 0 ? `${faucet.hoursLeft}h to go` : "24h met"}</span>
                    </div>
                    <div className="h-1 overflow-hidden bg-wire">
                      <div className="h-full bg-ion-primary transition-all duration-700" style={{ width: `${faucetPct}%` }} />
                    </div>
                    <p className="font-mono text-[10px] text-plasma/40">
                      {faucet.drippedThisWeek ? "Dripped this week" : faucet.eligible ? "Eligible — drips Monday" : "Not yet eligible"}
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 font-mono text-[11px] text-plasma/40">Connect a wallet to check status.</p>
                )}
              </div>
              <div className="flex items-center gap-3 sm:flex-col">
                <div className={`grid h-20 w-20 place-items-center rounded-full border ${faucet?.eligible ? "border-ion-primary text-ion-primary shadow-[0_0_20px_rgba(0,240,255,0.25)]" : "border-wire text-plasma/40"}`}>
                  <span className="font-display text-2xl">{faucet?.eligible ? "✓" : "—"}</span>
                </div>
                <span className="font-mono text-[10px] tracking-[0.08em] text-plasma/40">
                  {faucet?.eligible ? "Eligible" : "Locked"}
                </span>
              </div>
            </div>
          </WireBox>

          {/* Wallet lock + send */}
          <div className="grid gap-4 lg:grid-cols-2">
            <WireBox label="Wallet lock" tag="Password" className="p-0">
              <div className="space-y-3 p-5">
                <div className="flex gap-2">
                  <input
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="password (8+ chars)"
                    type="password"
                    className="ion-input flex-1"
                  />
                  <IonButton onClick={login} className="px-4">Unlock</IonButton>
                  <IonButton tone="secondary" onClick={enrollPw} className="px-4">Lock</IonButton>
                </div>
                <p className="font-mono text-[10px] text-plasma/40">Lock sets the password once, forever. Unlock opens the session.</p>
                {loginMsg && <p className="font-mono text-[11px] text-plasma/50">{loginMsg}</p>}
              </div>
            </WireBox>

            <WireBox label="Send $PHY" tag="2% burn" className="p-0">
              <div className="space-y-3 p-5">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    placeholder="send to @handle"
                    className="ion-input flex-1"
                  />
                  <input
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    inputMode="decimal"
                    className="ion-input w-full sm:w-24"
                  />
                  <IonButton onClick={sendCoins} className="px-4">Send</IonButton>
                </div>
                {sendMsg && <p className="font-mono text-[11px] text-plasma/50">{sendMsg}</p>}
                <p className="font-mono text-[10px] text-plasma/40">Sends burn 2% (min 0.01). Recipient capped at 10,000 $PHY.</p>
                {history.length > 0 && (
                  <div className="border-t border-wire pt-3">
                    <p className="font-mono text-[10px] tracking-[0.08em] text-plasma/40">Recent moves</p>
                    {history.map((h) => (
                      <p key={h.id} className="mt-1 font-mono text-[11px] text-plasma/50">
                        {h.from_user === me.id ? `sent ${h.amount}` : `got ${h.amount}`} · {String(h.created_at).slice(5, 16).replace("T", " ")}
                      </p>
                    ))}
                  </div>
                )}
                <a href="/app/roadmap" className="block font-mono text-[11px] text-ion-primary underline">
                  Vote on the Road →
                </a>
              </div>
            </WireBox>
          </div>

          {/* Invites */}
          <WireBox label="Invite" tag="0.5 $PHY on first win" className="p-0">
            <div className="p-5">
              <p className="text-sm leading-relaxed text-plasma/70">
                Share your link. When someone you invited wins their first round, you get{" "}
                <span className="text-plasma">0.5 $PHY</span> — once per invitee, no cost to them.
              </p>
              <div className="mt-3 flex gap-2">
                <input
                  readOnly
                  value={inviteLink}
                  onFocus={(e) => e.target.select()}
                  className="ion-input flex-1 text-[11px]"
                />
                <IonButton onClick={copyInvite} tone={copied ? "primary" : "secondary"} className="shrink-0 px-4">
                  {copied ? "Copied" : "Copy"}
                </IonButton>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-px bg-wire">
                <div className="bg-void-lattice/80 p-3">
                  <DataReadout label="Invited" value={invites?.invite_count ?? "—"} tone="plasma" />
                </div>
                <div className="bg-void-lattice/80 p-3">
                  <DataReadout label="Rewarded" value={invites?.rewarded_count ?? "—"} tone="plasma" />
                </div>
                <div className="bg-void-lattice/80 p-3">
                  <DataReadout label="Earned" value={invites ? `+${Number(invites.earned).toFixed(2)}` : "+0.00"} unit="$PHY" tone="primary" />
                </div>
              </div>

              {invites && invites.invites.length > 0 ? (
                <div className="mt-4 border-t border-wire pt-3">
                  <p className="font-mono text-[10px] tracking-[0.08em] text-plasma/40">Recent invites</p>
                  <div className="mt-2 space-y-1">
                    {invites.invites.map((iv) => (
                      <div key={iv.id} className="flex items-center justify-between border-b border-wire/60 py-2 font-mono text-[11px]">
                        <span className="text-plasma">@{iv.nickname}</span>
                        <span className="text-plasma/40">{iv.created_at}</span>
                        <span className={iv.rewarded ? "text-ion-primary" : "text-plasma/40"}>
                          {iv.rewarded ? "+0.5 paid" : "pending"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-3 font-mono text-[11px] text-plasma/40">No invites yet — copy the link and bring the cohort.</p>
              )}
            </div>
          </WireBox>

          {msg && <p className="font-mono text-[11px] text-plasma/50">{msg}</p>}
        </div>
      )}
    </div>
  );
}
