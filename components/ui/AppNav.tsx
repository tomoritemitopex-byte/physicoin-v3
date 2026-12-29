"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { WireBox } from "@/components/ui-test/WireBox";
import { DataReadout } from "@/components/ui-test/DataReadout";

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

function Icon({ name, className = "" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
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
    function read() {
      try {
        const raw = localStorage.getItem("physi_profile");
        const p = raw ? JSON.parse(raw) : null;
        setHandle(p?.nickname || "");
        setBalance(p?.mining_balance != null ? String(p.mining_balance) : "");
      } catch {}
    }
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);

  if (!handle || !balance) return null;
  return (
    <span className="font-mono text-[9px] leading-none tracking-tighter text-ion-primary/60">
      @{handle} · {Number(balance).toFixed(1)} $PHY
    </span>
  );
}

export default function AppNav() {
  const pathname = usePathname() || "";
  const isActive = (href: string) => pathname === href;

  return (
    <header className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 w-full max-w-md px-4 md:hidden">
      <WireBox 
        className="p-1.5 bg-void/40 backdrop-blur-xl border-wire/40 rounded-full"
        glow="primary"
      >
        <nav className="flex items-center justify-around gap-1">
          {TABS.map((t) => {
            const active = isActive(t.href);
            const showWallet = t.label === "Profile";
            
            return (
              <Link
                key={t.href}
                href={t.href}
                className="relative flex flex-1 flex-col items-center justify-center gap-1 py-2 min-w-[64px]"
                aria-current={active ? "page" : undefined}
              >
                {/* Active Indicator: Ion Glow */}
                {active && (
                  <span
                    className="absolute inset-0 rounded-full bg-ion-primary/10 shadow-[0_0_15px_rgba(0,240,255,0.15)] transition-all duration-300"
                  />
                )}
                
                <div className={`relative z-10 transition-colors duration-300 ${active ? "text-ion-primary" : "text-plasma/40"}`}>
                  <Icon name={t.icon} className="h-5 w-5" />
                </div>

                <span className={`relative z-10 text-[10px] font-mono tracking-[0.06em] transition-colors duration-300 ${active ? "text-ion-primary" : "text-plasma/45"}`}>
                  {t.label}
                </span>
                
                {showWallet && (
                   <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <WalletLine />
                   </div>
                )}
              </Link>
            );
          })}
        </nav>
      </WireBox>
    </header>
  );
}
