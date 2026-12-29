"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type ElmMiningApp = {
  ports: Record<string, unknown>;
};

type ElmMiningFlags = {
  uid: string | null;
  session: string;
  handle: string;
};

export default function ElmMining() {
  const holderRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [flags, setFlags] = useState<ElmMiningFlags | null>(null);

  useEffect(() => {
    let uid: string | null = null;
    let handle = "";
    let session = "";
    try {
      const raw = localStorage.getItem("physi_profile");
      const profile = raw ? (JSON.parse(raw) as { id?: string; nickname?: string }) : null;
      uid = profile?.id || null;
      handle = profile?.nickname || "";
      session = localStorage.getItem("physi_session") || "";
    } catch {
      uid = null;
      handle = "";
      session = "";
    }
    setFlags({ uid, session, handle });
  }, []);

  useEffect(() => {
    if (!scriptReady || !flags) return;
    const holder = holderRef.current;
    const elm = (window as unknown as {
      Elm?: { Mining: { init: (options: { node: HTMLElement; flags: unknown }) => ElmMiningApp } };
    }).Elm;
    if (!holder || !elm) return;

    elm.Mining.init({ node: holder, flags });
  }, [scriptReady, flags]);

  return (
    <>
      <Script
        src="/elm/mining.js"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
      />
      <div ref={holderRef} />
    </>
  );
}
