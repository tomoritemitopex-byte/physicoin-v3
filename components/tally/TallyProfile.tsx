"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Me = {
  id: string;
  nickname: string;
  programme: string;
  level: string;
  mining_balance: string | number;
};

type Invitee = { id: string; nickname: string; created_at: string; rewarded?: boolean };
type Invites = { invite_count: number; rewarded_count: number; earned: string; invites: Invitee[] };
type Faucet = { votes: number; hoursLeft: number; eligible: boolean; drippedThisWeek: boolean; week: string };
type Transfer = { id: string; from_user: string; amount: string | number; created_at: string };

const PROGRAMMES = ["PHYS", "ANAT", "BIOCHEM", "MBBS", "PHARM", "NURS", "BMLS", "COMMED"];
const LEVELS = ["100L", "200L", "300L", "400L", "500L", "600L"];

function handleProblem(h: string): string | null {
  if (!h) return "Pick a handle.";
  if (h.length < 3) return "At least 3 characters.";
  if (h.length > 24) return "Keep it under 24 characters.";
  if (!/^[a-z0-9_]+$/.test(h)) return "Lowercase letters, numbers and _ only.";
  if (!h.includes("_")) return "Include an underscore — e.g. sam_07.";
  if (!/[0-9]/.test(h)) return "Include a digit — e.g. sam_07.";
  return null;
}

function shortTime(iso: string): string {
  return String(iso || "").replace("T", " ").slice(5, 16);
}

export default function TallyProfile() {
  const [hydrated, setHydrated] = useState(false);
  const [origin, setOrigin] = useState("");
  const [me, setMe] = useState<Me | null>(null);
  const [session, setSession] = useState("");
  const [invites, setInvites] = useState<Invites | null>(null);
  const [faucet, setFaucet] = useState<Faucet | null>(null);
  const [history, setHistory] = useState<Transfer[]>([]);
  const [accountMsg, setAccountMsg] = useState("");
  const [lockMsg, setLockMsg] = useState("");
  const [sendMsg, setSendMsg] = useState("");
  const [busySignup, setBusySignup] = useState(false);
  const [busyLock, setBusyLock] = useState(false);
  const [busySend, setBusySend] = useState(false);
  const [copied, setCopied] = useState(false);

  // create form
  const [nickname, setNickname] = useState("");
  const [fullName, setFullName] = useState("");
  const [programme, setProgramme] = useState("PHYS");
  const [level, setLevel] = useState("100L");

  // lock + send + faucet
  const [password, setPassword] = useState("");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");

  const loadProfile = useCallback(async (id: string, tok: string) => {
    try {
      const r = await fetch(`/api/profile?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok && j.user) {
        const u = j.user as Me;
        setMe(u);
        try {
          localStorage.setItem(
            "physi_profile",
            JSON.stringify({
              id: u.id,
              nickname: u.nickname,
              programme: u.programme,
              level: u.level,
              mining_balance: u.mining_balance,
            })
          );
        } catch {}
        if (j.invites) setInvites(j.invites);
      }
    } catch {}
    try {
      const fr = await fetch(`/api/faucet?user_id=${encodeURIComponent(id)}`, { cache: "no-store" });
      const fj = await fr.json().catch(() => ({}));
      if (fr.ok && fj.ok) {
        setFaucet({
          votes: Number(fj.votes) || 0,
          hoursLeft: Number(fj.hoursLeft) || 0,
          eligible: !!fj.eligible,
          drippedThisWeek: !!fj.drippedThisWeek,
          week: String(fj.week || ""),
        });
      }
    } catch {}
    if (tok) {
      try {
        const hr = await fetch(`/api/wallet/send?user_id=${encodeURIComponent(id)}`, {
          headers: { authorization: `Bearer ${tok}` },
          cache: "no-store",
        });
        const hj = await hr.json().catch(() => ({}));
        if (hr.ok && hj.ok && Array.isArray(hj.transfers)) setHistory(hj.transfers.slice(0, 10));
      } catch {}
    }
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    let stored: Me | null = null;
    let tok = "";
    try {
      const raw = localStorage.getItem("physi_profile");
      stored = raw ? (JSON.parse(raw) as Me) : null;
      tok = localStorage.getItem("physi_session") || "";
    } catch {}
    setMe(stored);
    setSession(tok);
    setHydrated(true);
    if (stored?.id) loadProfile(stored.id, tok);
  }, [loadProfile]);

  const balanceNum = Number(me?.mining_balance ?? 0) || 0;
  const balanceText = `${balanceNum} $PHY`;
  const capPct = Math.min(100, Math.max(2, (balanceNum / 10000) * 100));
  const inviteLink = me && origin ? `${origin}/join?ref=${me.id}` : "";
  const faucetText = useMemo(() => {
    if (!faucet) return "Loading faucet…";
    if (faucet.drippedThisWeek) return "Dripped this ISO week — next drip next week.";
    if (faucet.eligible) return "Eligible now — one drip per ISO week.";
    return `${faucet.votes}/3 votes · ${faucet.hoursLeft}h left before eligible.`;
  }, [faucet]);

  async function createHandle() {
    const problem = handleProblem(nickname);
    if (problem) {
      setAccountMsg(problem);
      return;
    }
    setBusySignup(true);
    setAccountMsg("Creating…");
    try {
      const r = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          nickname,
          full_name: fullName || nickname,
          programme,
          level,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok && j.user) {
        const u = j.user as Me;
        setMe(u);
        try {
          localStorage.setItem("physi_profile", JSON.stringify(u));
        } catch {}
        setAccountMsg("Handle created! Lock the wallet below to open a session.");
      } else {
        setAccountMsg(String(j.message || "Handle failed — try another."));
      }
    } catch {
      setAccountMsg("Network error — try again.");
    } finally {
      setBusySignup(false);
    }
  }

  async function auth(enroll: boolean) {
    if (!me) return;
    if (!password) {
      setLockMsg(enroll ? "Pick a password of at least 8 characters." : "Enter your password to unlock.");
      return;
    }
    setBusyLock(true);
    setLockMsg(enroll ? "Locking wallet…" : "Signing in…");
    try {
      const r = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: me.id, password, ...(enroll ? { enroll: true } : {}) }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok && j.token) {
        setSession(j.token);
        try {
          localStorage.setItem("physi_session", j.token);
        } catch {}
        setPassword("");
        setLockMsg(enroll ? "Wallet locked — session opened." : "Signed in — wallet unlocked.");
        loadProfile(me.id, j.token);
      } else {
        const code = j.code || "";
        if (code === "NOT_ENROLLED") setLockMsg("No password yet — use Lock to set one.");
        else setLockMsg(String(j.message || "Sign-in failed."));
      }
    } catch {
      setLockMsg("Network error — try again.");
    } finally {
      setBusyLock(false);
    }
  }

  async function send() {
    if (!me) return;
    if (!session) {
      setSendMsg("Locked — unlock your wallet above first.");
      return;
    }
    if (!to.trim() || !amount.trim()) {
      setSendMsg("Add a recipient handle and an amount.");
      return;
    }
    setBusySend(true);
    setSendMsg("Sending…");
    try {
      const rc = await fetch(`/api/profile?nickname=${encodeURIComponent(to.trim().replace(/^@/, ""))}`);
      const rj = await rc.json().catch(() => ({}));
      if (!rc.ok || !rj.ok || !rj.user?.id) {
        setSendMsg("Recipient not found — check the handle.");
        return;
      }
      const r = await fetch("/api/wallet/send", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${session}` },
        body: JSON.stringify({ from_user_id: me.id, to_user_id: rj.user.id, amount: amount.trim() }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setSendMsg(`Sent — to @${rj.user.nickname}`);
        setTo("");
        setAmount("");
        loadProfile(me.id, session);
      } else {
        setSendMsg(String(j.message || "Send failed."));
      }
    } catch {
      setSendMsg("Network error — try again.");
    } finally {
      setBusySend(false);
    }
  }

  async function signOut() {
    try {
      localStorage.removeItem("physi_profile");
      localStorage.removeItem("physi_session");
    } catch {}
    setMe(null);
    setSession("");
    setInvites(null);
    setFaucet(null);
    setHistory([]);
    setAccountMsg("");
    setLockMsg("");
    setSendMsg("");
  }

  function copyInvite() {
    if (!inviteLink) return;
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(inviteLink)
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        })
        .catch(() => {});
    }
  }

  if (!hydrated) {
    return (
      <div className="tally-stage tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
        <p className="kicker stage-kicker">YOUR WALLET / PROFILE</p>
        <h1 className="mt-1.5 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[64px]">
          PROFILE.
        </h1>
        <p className="mt-4 font-mono text-[10px] text-paper2/65">Reading your wallet…</p>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="tally-stage tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
        <div>
          <p className="kicker stage-kicker">YOUR WALLET / PROFILE</p>
          <h1 className="mt-1.5 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[64px]">
            PROFILE.
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-paper2/78">
            A coin is a sealed round you keep.
          </p>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,520px)_minmax(0,400px)] lg:items-start">
          <div className="tally-card tally-rise p-5">
            <div className="flex items-start gap-4">
              <div className="tally-coin tally-coin-empty !h-20 !w-20 !border-2" aria-hidden="true">
                <span className="font-mono text-[9px] font-semibold text-muted">$PHY</span>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">PROFILE / NO WALLET</p>
                <h2 className="mt-2 font-display text-[28px] font-bold leading-[0.95] text-ink">NO HANDLE YET.</h2>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">Create a handle to hold $PHY.</p>
              </div>
            </div>

            <hr className="tally-rule my-4" />

            <div className="space-y-3">
              <label className="block">
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Handle</span>
                <input
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value.toLowerCase().replace(/\s/g, ""))}
                  placeholder="alex_02"
                  autoCapitalize="none"
                  autoComplete="username"
                  className="mt-1"
                />
              </label>
              <p className="font-mono text-[9px] leading-relaxed text-muted">
                lowercase · include _ and a digit · no real name needed
              </p>
              <label className="block">
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Display name (optional)</span>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="What coursemates see"
                  className="mt-1"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Programme</span>
                  <select value={programme} onChange={(e) => setProgramme(e.target.value)} className="mt-1">
                    {PROGRAMMES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Level</span>
                  <select value={level} onChange={(e) => setLevel(e.target.value)} className="mt-1">
                    {LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <button onClick={createHandle} disabled={busySignup} className="tally-btn w-full">
                {busySignup ? "CREATING…" : "CREATE HANDLE"}
              </button>
              {accountMsg && (
                <p role="status" className="border border-border bg-paper px-3 py-2 font-mono text-[10px] leading-relaxed text-ink">
                  {accountMsg}
                </p>
              )}
              <p className="text-center font-mono text-[9px] text-muted">
                Or use the full sign-up on <a href="/join" className="tally-link">/join</a>.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="tally-stage tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker stage-kicker">YOUR WALLET / PROFILE</p>
          <h1 className="mt-1.5 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[64px]">
            PROFILE.
          </h1>
          <p className="mt-2 max-w-[600px] text-sm leading-relaxed text-paper2/78">
            A coin is a sealed round you keep.
          </p>
        </div>
        <p className="font-mono text-[10px] tracking-[0.08em] text-paper2/65">CAP 10,000 $PHY</p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_430px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="tally-card tally-rise p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[30px] font-bold leading-none text-ink">@{me.nickname}</h2>
              <span className={`tally-tag ${session ? "tally-tag-sage" : "tally-tag-oxide"}`}>
                {session ? "WALLET UNLOCKED" : "WALLET LOCKED"}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-[9px] text-muted">
              {me.programme} · {me.level} · {session ? "session open" : "session closed"}
            </p>

            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <div className="tally-float depth-coin" aria-hidden="true">
                <div className="tally-coin3d">
                  {[-13, -8, -3, 2, 7, 12].map((z) => (
                    <span key={z} className="tally-coin-layer" style={{ transform: `translateZ(${z}px)` }} />
                  ))}
                  <div className="tally-coin-face tally-coin-front">
                    <p className="font-display text-[38px] font-extrabold leading-[0.86]">PHY</p>
                    <p className="mt-1 font-mono text-[6px] tracking-[0.08em]">ONE TRUE ROUND</p>
                    <p className="font-mono text-[6px] tracking-[0.1em]">KEPT, NOT SPENT</p>
                  </div>
                  <div className="tally-coin-face tally-coin-back">
                    <p className="font-display text-[32px] font-extrabold leading-none text-primary">TRUE</p>
                    <p className="mt-1 font-mono text-[6px] tracking-[0.14em]">BY VOTE</p>
                  </div>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">WALLET BALANCE</p>
                <p className="mt-1 break-words font-display text-[44px] font-bold leading-[0.9] tracking-[-0.02em] text-ink sm:text-[60px]">
                  {balanceText}
                </p>
                <div className="mt-2 h-2.5 border border-ink bg-paper2 p-[1px]">
                  <div className="h-full bg-gold" style={{ width: `${capPct}%` }} />
                </div>
                <div className="cap-object mt-2">
                  <span className="font-display text-[26px] font-extrabold leading-none text-sage-ink">10,000</span>
                  <span className="font-mono text-[8px] uppercase leading-relaxed tracking-[0.12em] text-muted">
                    CAP · $PHY
                    <br />
                    no balance above
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <p className="font-mono text-[9px] text-muted">
                {session ? "Signed in." : "Lock sets the password once, forever."}
              </p>
              <button onClick={signOut} className="font-mono text-[10px] uppercase tracking-[0.08em] text-primary underline">
                SIGN OUT
              </button>
            </div>
          </div>

          <div className="tally-card-flat p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">SEND $PHY</p>
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_76px_auto] gap-2">
              <input
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="to @handle"
                aria-label="Recipient handle"
              />
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                inputMode="decimal"
                aria-label="Amount"
              />
              <button onClick={send} disabled={busySend} className="tally-btn !px-4">
                {busySend ? "…" : "SEND"}
              </button>
            </div>
            {sendMsg && (
              <p role="status" className="mt-2 border border-border bg-paper px-2.5 py-1.5 font-mono text-[10px] text-ink">
                {sendMsg}
              </p>
            )}
            <div className="burn-object mt-3">
              <span className="font-display text-[32px] font-extrabold leading-none text-gold">2%</span>
              <span className="font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-muted">
                BURN · MIN 0.01
                <br />
                NO CASH-OUT
              </span>
            </div>
            {history.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
                {history.map((t) => (
                  <span key={t.id} className="move-chip">
                    {t.from_user === me.id ? "sent " : "got "}
                    {String(t.amount)} · {shortTime(t.created_at)}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="tally-card-flat p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">FAUCET · 1 $PHY/WEEK</p>
              <span className={`tally-tag ${faucet?.eligible && !faucet.drippedThisWeek ? "tally-tag-sage" : ""}`}>
                {faucet ? (faucet.drippedThisWeek ? "DRIPPED" : faucet.eligible ? "ELIGIBLE" : "WAITING") : "…"}
              </span>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              Vote on 3 timetable slips + wait 24h from handle creation. One drip per ISO week.
            </p>
            <p className="mt-2 font-mono text-[9px] leading-relaxed text-ink">{faucetText}</p>
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <div className="tally-card-flat p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">WALLET LOCK</p>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="password (8+ chars)"
              className="mt-2"
              autoComplete="current-password"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button onClick={() => auth(false)} disabled={busyLock} className="tally-btn min-h-[40px] px-4">
                {busyLock ? "…" : "UNLOCK"}
              </button>
              <button onClick={() => auth(true)} disabled={busyLock} className="tally-btn tally-btn-secondary min-h-[40px] px-4">
                LOCK
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-muted">
              Lock sets the password once, forever. Unlock opens the session.
            </p>
            {lockMsg && (
              <p role="status" className="mt-2 border border-border bg-paper px-2.5 py-1.5 font-mono text-[10px] leading-relaxed text-ink">
                {lockMsg}
              </p>
            )}
          </div>

          <div className="tally-card-flat p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">INVITE / 0.5 $PHY FIRST WIN</p>
            <p className="mt-2 text-[12px] leading-relaxed text-ink">
              Send your link. When they win their first round and the reward is actually paid, 0.5 $PHY is credited to
              you.
            </p>
            <div className="mt-2 flex gap-2">
              <p className="min-w-0 flex-1 truncate border border-border bg-paper px-2.5 py-2 font-mono text-[9px] leading-5 text-muted">
                {inviteLink || "…"}
              </p>
              <button onClick={copyInvite} className="tally-btn min-h-[40px] px-3">
                {copied ? "COPIED" : "COPY"}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="border border-border bg-paper px-2 py-2.5 text-center">
                <p className="font-display text-[20px] font-bold leading-none text-ink">{invites ? invites.invite_count : "—"}</p>
                <p className="mt-1 font-mono text-[7px] uppercase tracking-[0.08em] text-muted">Invited</p>
              </div>
              <div className="border border-border bg-paper px-2 py-2.5 text-center">
                <p className="font-display text-[20px] font-bold leading-none text-ink">{invites ? invites.rewarded_count : "—"}</p>
                <p className="mt-1 font-mono text-[7px] uppercase tracking-[0.08em] text-muted">Rewarded</p>
              </div>
              <div className="border border-border bg-paper px-2 py-2.5 text-center">
                <p className="font-display text-[20px] font-bold leading-none text-sage-ink">
                  +{invites ? Number(invites.earned || 0).toFixed(2) : "0.00"}
                </p>
                <p className="mt-1 font-mono text-[7px] uppercase tracking-[0.08em] text-muted">$PHY earned</p>
              </div>
            </div>
            {invites && invites.invites.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
                {invites.invites.map((inv) => (
                  <span key={inv.id} className="invite-chip">
                    <span className="font-semibold text-ink">@{inv.nickname}</span>
                    <span className={`${inv.rewarded ? "text-sage-ink" : "text-muted"}`}>
                      {inv.rewarded ? "+0.5 paid" : "pending"}
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-3 font-mono text-[9px] leading-relaxed text-muted">
                No invites yet — copy the link and bring the cohort.
              </p>
            )}
          </div>

          <div className="tally-card-cobalt p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink">NO CASH-OUT</p>
            <p className="mt-2 text-[12px] leading-relaxed text-ink">
              Transfers are wallet-to-wallet only. 2% burn, minimum 0.01. Recipient is capped at 10,000 $PHY.
            </p>
          </div>

          {accountMsg && (
            <p role="status" className="border border-border bg-paper px-3 py-2 font-mono text-[10px] leading-relaxed text-ink">
              {accountMsg}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
