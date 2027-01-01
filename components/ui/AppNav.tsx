"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Tab = { href: string; label: string; icon: keyof typeof ICONS };

const ICONS = {
  road: (
    <>
      <path d="M5 20c4-2 2-6 5-8s6 1 8-2 1-5 2-6" />
      <circle cx="5" cy="20" r="1.6" />
      <circle cx="19" cy="4" r="1.6" />
    </>
  ),
  feed: (
    <>
      <path d="M5 5h14v14H5z" />
      <path d="M8 9h8M8 12h8M8 15h5" />
    </>
  ),
  mine: (
    <>
      <path d="M4 20l8-8M12 12l7-7" />
      <path d="M14 4l6 6M13 5l6 6" />
      <path d="M4 15h5v5H4z" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8M9.5 10.5h5M9.5 13.5h5" />
    </>
  ),
} as const;

const TABS: ReadonlyArray<Tab> = [
  { href: "/app/roadmap", label: "Road", icon: "road" },
  { href: "/app", label: "Feed", icon: "feed" },
  { href: "/app/mining", label: "Mine", icon: "mine" },
  { href: "/app/profile", label: "Profile", icon: "profile" },
] as const;

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#14110e]";

function Icon({ name, className = "" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {ICONS[name]}
    </svg>
  );
}

function WalletLine() {
  const [handle, setHandle] = useState("");
  const [balance, setBalance] = useState("");

  useEffect(() => {
    let alive = true;
    function read() {
      try {
        const raw = localStorage.getItem("physi_profile");
        const p = raw ? JSON.parse(raw) : null;
        setHandle(p?.nickname || "");
        setBalance(p?.mining_balance != null ? String(p.mining_balance) : "");
        return p?.id || null;
      } catch {
        return null;
      }
    }
    read();
    window.addEventListener("storage", read);
    async function refresh() {
      const id = read();
      if (!id || !alive) return;
      try {
        const r = await fetch(`/api/profile?id=${encodeURIComponent(id)}`);
        if (!r.ok) return;
        const j = await r.json();
        if (!alive || !j?.ok || !j.user) return;
        setHandle(j.user.nickname || "");
        if (j.user.mining_balance != null) setBalance(String(j.user.mining_balance));
        const raw = localStorage.getItem("physi_profile");
        const p = raw ? JSON.parse(raw) : null;
        if (p) localStorage.setItem("physi_profile", JSON.stringify({ ...p, mining_balance: j.user.mining_balance }));
      } catch {}
    }
    const t = setInterval(refresh, 20000);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener("storage", read);
    };
  }, []);

  if (!handle || !balance) return null;
  return (
    <span className="font-mono text-[10px] leading-none text-paper2">
      @{handle} · {Number(balance).toFixed(1)} $PHY
    </span>
  );
}

export default function AppNav() {
  const pathname = usePathname() || "";
  const isActive = (href: string) => pathname === href;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#14110e]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className={`flex items-center gap-2.5 ${FOCUS}`} aria-label="PHYSI home">
            <span aria-hidden="true" className="h-[18px] w-[18px] rounded-[2px] bg-primary" />
            <span className="font-display text-[20px] font-bold leading-none tracking-[0.04em] text-ink">PHYSI</span>
            <span className="hidden border-l border-white/15 pl-3 font-mono text-[10px] tracking-[0.1em] text-paper2/60 sm:inline">
              THE TALLY HOUSE
            </span>
          </Link>

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary navigation">
            {TABS.map((t) => {
              const active = isActive(t.href);
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-[44px] items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${FOCUS} ${
                    active
                      ? "text-[#E8B36A] underline decoration-2 underline-offset-[6px]"
                      : "text-paper2/65 hover:text-ink"
                  }`}
                >
                  <Icon name={t.icon} className="h-4 w-4" />
                  <span>{t.label}</span>
                </Link>
              );
            })}
            <WalletLine />
          </nav>
        </div>
      </header>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#14110e]/95 backdrop-blur-md lg:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto grid max-w-[560px] grid-cols-4">
          {TABS.map((t) => {
            const active = isActive(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[64px] flex-col items-center justify-center gap-1 border-t-2 px-1 py-2 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] ${FOCUS} ${
                  active ? "border-[#E8B36A] bg-white/[0.06] text-[#E8B36A]" : "border-transparent text-paper2/60"
                }`}
              >
                <Icon name={t.icon} className="h-5 w-5" />
                <span>{t.label}</span>
              </Link>
            );
          })}
        </div>
        <div className="h-[env(safe-area-inset-bottom)]" />
      </nav>
    </>
  );
}
