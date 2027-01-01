"use client";

import { useEffect, useState } from "react";

type Saved = { nickname?: string; programme?: string; level?: string; mining_balance?: string };

export default function HandleCard() {
  const [profile, setProfile] = useState<Saved | null>(null);

  useEffect(() => {
    function read() {
      try {
        const raw = localStorage.getItem("physi_profile");
        setProfile(raw ? (JSON.parse(raw) as Saved) : null);
      } catch {
        setProfile(null);
      }
    }
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);

  return (
    <div className="tally-card-flat tally-rise p-4">
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">YOUR HANDLE</p>
      {profile?.nickname ? (
        <>
          <p className="mt-1 font-display text-[22px] font-bold leading-none text-ink">@{profile.nickname}</p>
          <p className="mt-2 font-mono text-[9px] text-muted">
            {[profile.programme, profile.level].filter(Boolean).join(" · ")}
            {profile.mining_balance != null ? ` · ${Number(profile.mining_balance).toFixed(1)} $PHY` : ""}
          </p>
          <p className="mt-2 text-[12px] leading-snug text-muted">Your weight counts once per notice.</p>
        </>
      ) : (
        <>
          <p className="mt-1 font-display text-[22px] font-bold leading-none text-ink">NO HANDLE YET.</p>
          <p className="mt-2 text-[12px] leading-snug text-muted">Create a handle to vote with real weight.</p>
          <a href="/app/profile" className="tally-link mt-2 inline-block font-mono text-[10px] uppercase tracking-[0.08em]">
            GO TO PROFILE →
          </a>
        </>
      )}
    </div>
  );
}
