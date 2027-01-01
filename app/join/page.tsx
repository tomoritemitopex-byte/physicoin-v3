"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

// Open door to the node: anyone can create a handle and vote.
// Voluntary — nobody is charged, nobody is forced to send anything.
// ?ref=<user_id> names who invited you — they earn 0.5 $PHY on your first win, when actually paid.

const PROGRAMMES = [
  "PHYS", "CHEM", "BIOCHEM", "MICRO", "ANAT", "PHYSIO", "NURS", "MED", "PHARM", "LAW", "ECON", "ACCT", "COMP", "OTHER",
];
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

function JoinInner() {
  const searchParams = useSearchParams();
  const ref = searchParams.get("ref") || "";
  const [inviter, setInviter] = useState<string | null>(null);
  const [inviterId, setInviterId] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [programme, setProgramme] = useState("PHYS");
  const [level, setLevel] = useState("100L");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!ref) return;
    setInviterId(ref);
    fetch(`/api/profile?id=${encodeURIComponent(ref)}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setInviter(j.user.nickname);
        else setInviter(null);
      })
      .catch(() => {});
  }, [ref]);

  const handleIssue = useMemo(() => (nickname ? handleProblem(nickname) : null), [nickname]);
  const passwordIssue = password.length === 0 ? null : password.length < 8 ? "At least 8 characters." : null;
  const ready = !handleIssue && nickname.length > 0 && password.length >= 8;

  async function start() {
    const hErr = handleProblem(nickname);
    if (hErr) {
      setMsg(hErr);
      return;
    }
    if (password.length < 8) {
      setMsg("Pick a password of at least 8 characters.");
      return;
    }
    setBusy(true);
    setMsg("Creating your handle…");
    try {
      const c = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          full_name: nickname,
          nickname,
          programme,
          level,
          invited_by: ref || null,
        }),
      }).then((r) => r.json());
      if (!c.ok) {
        setMsg(c.message || "Handle failed — try another.");
        return;
      }
      localStorage.setItem("physi_profile", JSON.stringify(c.user));
      const sess = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: c.user.id, password, enroll: true }),
      }).then((r) => r.json());
      if (!sess.ok || !sess.token) {
        setMsg(sess.message || "Handle created — unlock the wallet on Profile.");
        return;
      }
      localStorage.setItem("physi_session", sess.token);
      setMsg(`Welcome, @${c.user.nickname}. You are in — vote on what moved.`);
      setDone(true);
    } catch {
      setMsg("Network error — check your data and tap again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="tally-stage tally-scene mx-auto min-h-screen max-w-md px-5 py-10 pb-24">
      <Link href="/" className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-paper2/65 hover:text-ink">
        ← PHYSI / THE TALLY HOUSE
      </Link>
      <div className="mt-6 text-center">
        <p className="kicker stage-kicker">OPEN DOOR</p>
        <h1 className="mt-2 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink">GET IN.</h1>
        <p className="mt-2 font-mono text-[9px] tracking-[0.06em] text-paper2/65">
          Free · no email · $PHY is campus credit, not cash
        </p>
      </div>

      {inviterId && (
        <div className="tally-card-flat tally-rise mt-5 p-4">
          {inviter ? (
            <>
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">INVITE CREDIT · 0.5 $PHY</p>
              <p className="mt-2 font-display text-[20px] font-bold leading-none text-ink">
                Invited by @{inviter}
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                They earn <span className="font-semibold text-ink">0.5 $PHY</span> when you win your first round and that
                reward is actually paid — no cost to you.
              </p>
            </>
          ) : (
            <p className="text-[12px] leading-relaxed text-muted">
              An invite link was used — your inviter gets 0.5 $PHY on your first win, when actually paid.
            </p>
          )}
        </div>
      )}

      {!done ? (
        <div className="tally-card tally-rise mt-5 space-y-3 p-5">
          <label className="block">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Handle</span>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value.toLowerCase().replace(/\s/g, ""))}
              placeholder="sam_07"
              autoCapitalize="none"
              autoComplete="username"
              className="mt-1"
            />
          </label>
          <p className="font-mono text-[9px] leading-relaxed text-muted">
            {handleIssue ? (
              <span className="text-primary">{handleIssue}</span>
            ) : (
              "lowercase · include _ and a digit · no real name needed"
            )}
          </p>

          <label className="block">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Password</span>
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="8+ characters"
              type="password"
              autoComplete="new-password"
              className="mt-1"
            />
          </label>
          {passwordIssue && <p className="font-mono text-[9px] text-primary">{passwordIssue}</p>}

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
          <p className="font-mono text-[9px] leading-relaxed text-muted">
            Your programme and level decide which notices you see. You can change them later.
          </p>

          <button onClick={start} disabled={busy || !ready} className="tally-btn w-full">
            {busy ? "CREATING…" : "CREATE MY HANDLE →"}
          </button>
          {msg && (
            <p role="status" className="border border-border bg-paper px-3 py-2 text-center font-mono text-[10px] leading-relaxed text-ink">
              {msg}
            </p>
          )}
        </div>
      ) : (
        <div className="tally-card tally-rise mt-5 space-y-3 p-5">
          <div className="border border-border bg-paper p-4">
            <p className="font-mono text-[11px] leading-relaxed text-ink">{msg}</p>
          </div>
          {inviter && (
            <p className="border border-border bg-paper px-4 py-3 font-mono text-[10px] leading-relaxed text-muted">
              First-win invite reward: 0.5 $PHY to @{inviter}, only when your first win is actually paid.
            </p>
          )}
          <Link href="/app" className="tally-btn w-full">
            SEE WHAT MOVED →
          </Link>
          <Link href="/app/mining" className="tally-btn tally-btn-secondary w-full">
            GO TO MINE
          </Link>
        </div>
      )}
    </main>
  );
}

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-6 py-16 text-center">
          <p className="font-mono text-xs text-muted">Loading…</p>
        </main>
      }
    >
      <JoinInner />
    </Suspense>
  );
}
