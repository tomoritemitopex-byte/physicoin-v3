"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Tab = { href: string; label: string; icon: keyof typeof ICONS };

const ICONS = {
  road: (
    <path d="M4 19c3-3 2-7 4-9s5 0 6-3M4 19h16" />
  ),
  feed: (
    <>
      <circle cx="5.5" cy="5.5" r="1.5" />
      <circle cx="13.5" cy="5.5" r="1.5" />
      <circle cx="5.5" cy="13.5" r="1.5" />
      <circle cx="13.5" cy="13.5" r="1.5" />
    </>
  ),
  mine: (
    <>
      <path d="M3 20l7-7M14 4l6 6M13 5l6 6M4 4l16 16" />
      <path d="M14 4a4 4 0 016 6" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0116 0" />
    </>
  ),
} as const;

const TABS: ReadonlyArray<Tab> = [
  { href: "/app/roadmap", label: "Road", icon: "road" },
  { href: "/app", label: "Feed", icon: "feed" },
  { href: "/app/mining", label: "Mine", icon: "mine" },
  { href: "/app/profile", label: "Profile", icon: "profile" },
] as const;

const FOCUS_CLASSES = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-ink";

function Icon({ name, className = "" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="square"
      strokeLinejoin="miter"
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
    // localStorage never updates in the tab that wrote it, and balances move
    // server-side after mining rounds — re-read the ledger, not the cache.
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
    <span className="text-[10px] leading-none font-mono text-ink/80">
      @{handle} · {Number(balance).toFixed(1)} $PHY
    </span>
  );
}

export default function AppNav() {
  const pathname = usePathname() || "";
  const isActive = (href: string) => pathname === href;

  const tabClasses = (active: boolean) =>
    `inline-flex items-center gap-1.5 flex-col justify-center border-2 px-2 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition min-w-[44px] min-h-[44px] ${FOCUS_CLASSES} ${active ? "border-ink bg-lime shadow-brutal-sm" : "border-transparent text-ink/90 hover:border-ink hover:text-ink"}`;

  return (
    <>
      <header className="sticky top-0 z-40 border-b-[3px] border-ink bg-paper">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link href="/" className={`flex items-center gap-2.5 ${FOCUS_CLASSES}`} aria-label="PHYSI home">
            <span className="grid h-9 w-9 place-items-center border-[3px] border-ink bg-lime font-display text-base shadow-brutal-sm">
              P
            </span>
            <span className="font-display text-base tracking-tight">PHYSI</span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
            {TABS.map((t) => {
              const active = isActive(t.href);
              const showWallet = t.label === "Profile";
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  className={tabClasses(active)}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon name={t.icon} className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                  {showWallet && <WalletLine />}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t-2 border-ink/15 bg-lime/70">
          <p className="mx-auto max-w-[1280px] px-4 py-1 text-center font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/70 sm:px-6">
            advisory feed · campus live · not official university communication
          </p>
        </div>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-ink bg-paper lg:hidden" aria-label="Mobile navigation">
        <div className="mx-auto flex max-w-[560px] items-stretch justify-between px-1.5 py-1.5">
          {TABS.map((t) => {
            const active = isActive(t.href);
            const showWallet = t.label === "Profile";
            return (
              <Link
                key={t.href}
                href={t.href}
                className={`flex flex-1 flex-col items-center gap-0.5 border-2 px-1 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.06em] transition min-w-[44px] min-h-[44px] ${FOCUS_CLASSES} ${active ? "border-ink bg-lime text-ink" : "border-transparent text-ink/60"}`}
                aria-current={active ? "page" : undefined}
              >
                <Icon name={t.icon} className="h-5 w-5" />
                <span>{t.label}</span>
                {showWallet && <WalletLine />}
              </Link>
            );
          })}
        </div>
        <div className="h-[env(safe-area-inset-bottom)]" />
      </nav>
    </>
  );
}
