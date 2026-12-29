"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type ElmRoundsApp = {
  ports: {
    saveRoundsCache: {
      subscribe: (callback: (value: string) => void) => void;
      unsubscribe: (callback: (value: string) => void) => void;
    };
    saveLeadersCache: {
      subscribe: (callback: (value: string) => void) => void;
      unsubscribe: (callback: (value: string) => void) => void;
    };
  };
};

type ElmRoundsFlags = {
  cachedRounds: unknown;
  cachedLeaders: unknown;
};

const ROUNDS_CACHE = "physi_rounds_cache_v3";
const LEADERS_CACHE = "physi_leaders_cache_v3";

export default function ElmRounds() {
  const holderRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [flags, setFlags] = useState<ElmRoundsFlags | null>(null);

  useEffect(() => {
    let cachedRounds: unknown = [];
    let cachedLeaders: unknown = [];
    try {
      const rawRounds = localStorage.getItem(ROUNDS_CACHE);
      if (rawRounds) cachedRounds = JSON.parse(rawRounds);
      const rawLeaders = localStorage.getItem(LEADERS_CACHE);
      if (rawLeaders) cachedLeaders = JSON.parse(rawLeaders);
    } catch {
      cachedRounds = [];
      cachedLeaders = [];
    }
    setFlags({ cachedRounds, cachedLeaders });
  }, []);

  useEffect(() => {
    if (!scriptReady || !flags) return;
    const holder = holderRef.current;
    const elm = (window as unknown as {
      Elm?: { Rounds: { init: (options: { node: HTMLElement; flags: unknown }) => ElmRoundsApp } };
    }).Elm;
    if (!holder || !elm) return;

    const app = elm.Rounds.init({ node: holder, flags });

    const onSaveRounds = (value: string) => {
      try {
        localStorage.setItem(ROUNDS_CACHE, value);
      } catch {}
    };
    app.ports.saveRoundsCache.subscribe(onSaveRounds);

    const onSaveLeaders = (value: string) => {
      try {
        localStorage.setItem(LEADERS_CACHE, value);
      } catch {}
    };
    app.ports.saveLeadersCache.subscribe(onSaveLeaders);

    return () => {
      app.ports.saveRoundsCache.unsubscribe(onSaveRounds);
      app.ports.saveLeadersCache.unsubscribe(onSaveLeaders);
    };
  }, [scriptReady, flags]);

  return (
    <>
      <Script
        src="/elm/rounds.js"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
      />
      <div ref={holderRef} />
    </>
  );
}
