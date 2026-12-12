"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type ElmBoardApp = {
  ports: {
    saveChainCache: {
      subscribe: (callback: (value: string) => void) => void;
      unsubscribe: (callback: (value: string) => void) => void;
    };
    saveAliasCache: {
      subscribe: (callback: (value: string) => void) => void;
      unsubscribe: (callback: (value: string) => void) => void;
    };
    saveGrowthCache: {
      subscribe: (callback: (value: string) => void) => void;
      unsubscribe: (callback: (value: string) => void) => void;
    };
    saveHeatBoost: {
      subscribe: (callback: (value: string) => void) => void;
      unsubscribe: (callback: (value: string) => void) => void;
    };
    clearHeatBoost: {
      subscribe: (callback: () => void) => void;
      unsubscribe: (callback: () => void) => void;
    };
    identityPush: {
      send: (value: unknown) => void;
    };
  };
};

type ElmBoardFlags = {
  uid: string | null;
  handle: string;
  session: string;
  chainCache: unknown;
  aliasCache: unknown[];
  growthCache: unknown;
  heatBoost: string | null;
};

const CHAIN_CACHE_KEY = "physi_chain_cache_v3";
const HEAT_BOOST_KEY = "physi_heat_boost";
const ALIAS_CACHE_KEY = "physi_alias_cache_v3";
const GROWTH_CACHE_KEY = "physi_growth_pulse_cache_v3";

function readIdentity(): { uid: string | null; handle: string; session: string } {
  try {
    const raw = localStorage.getItem("physi_profile");
    const p = raw ? JSON.parse(raw) : null;
    return {
      uid: p?.id || null,
      handle: p?.nickname || "",
      session: localStorage.getItem("physi_session") || "",
    };
  } catch {
    return { uid: null, handle: "", session: "" };
  }
}

export default function ElmBoard() {
  const holderRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [flags, setFlags] = useState<ElmBoardFlags | null>(null);

  useEffect(() => {
    let chainCache: unknown = null;
    let aliasCache: unknown[] = [];
    let growthCache: unknown = null;
    let heatBoost: string | null = null;
    try {
      const rawChain = localStorage.getItem(CHAIN_CACHE_KEY);
      if (rawChain) {
        const c = JSON.parse(rawChain);
        if (Array.isArray(c?.blocks) && c.blocks.length > 0) chainCache = { blocks: c.blocks, schedule: c.schedule ?? null };
      }
      const rawAlias = localStorage.getItem(ALIAS_CACHE_KEY);
      if (rawAlias) {
        const c = JSON.parse(rawAlias);
        if (Array.isArray(c?.proposals)) aliasCache = c.proposals;
      }
      const rawGrowth = localStorage.getItem(GROWTH_CACHE_KEY);
      if (rawGrowth) {
        const c = JSON.parse(rawGrowth);
        const { ts, ...rest } = c;
        growthCache = rest;
      }
      const rawBoost = localStorage.getItem(HEAT_BOOST_KEY);
      if (rawBoost) {
        const p = JSON.parse(rawBoost);
        if (p?.buildingId && Date.now() - (p.ts || 0) < 10 * 60 * 1000) {
          heatBoost = p.buildingId;
        } else {
          localStorage.removeItem(HEAT_BOOST_KEY);
        }
      }
    } catch {}
    const identity = readIdentity();
    setFlags({ ...identity, chainCache, aliasCache, growthCache, heatBoost });
  }, []);

  useEffect(() => {
    if (!scriptReady || !flags) return;
    const holder = holderRef.current;
    const elm = (window as unknown as {
      Elm?: { Board: { init: (options: { node: HTMLElement; flags: unknown }) => ElmBoardApp } };
    }).Elm;
    if (!holder || !elm) return;

    const app = elm.Board.init({ node: holder, flags });

    const onSaveChainCache = (value: string) => {
      try {
        localStorage.setItem(CHAIN_CACHE_KEY, value);
      } catch {}
    };
    const onSaveAliasCache = (value: string) => {
      try {
        localStorage.setItem(ALIAS_CACHE_KEY, value);
      } catch {}
    };
    const onSaveGrowthCache = (value: string) => {
      try {
        localStorage.setItem(GROWTH_CACHE_KEY, value);
      } catch {}
    };
    const onSaveHeatBoost = (value: string) => {
      try {
        const parsed = JSON.parse(value);
        parsed.ts = Date.now();
        localStorage.setItem(HEAT_BOOST_KEY, JSON.stringify(parsed));
      } catch {}
    };
    const onClearHeatBoost = () => {
      try {
        localStorage.removeItem(HEAT_BOOST_KEY);
      } catch {}
    };
    const onFocus = () => {
      app.ports.identityPush.send(readIdentity());
    };

    app.ports.saveChainCache.subscribe(onSaveChainCache);
    app.ports.saveAliasCache.subscribe(onSaveAliasCache);
    app.ports.saveGrowthCache.subscribe(onSaveGrowthCache);
    app.ports.saveHeatBoost.subscribe(onSaveHeatBoost);
    app.ports.clearHeatBoost.subscribe(onClearHeatBoost);
    window.addEventListener("focus", onFocus);

    return () => {
      app.ports.saveChainCache.unsubscribe(onSaveChainCache);
      app.ports.saveAliasCache.unsubscribe(onSaveAliasCache);
      app.ports.saveGrowthCache.unsubscribe(onSaveGrowthCache);
      app.ports.saveHeatBoost.unsubscribe(onSaveHeatBoost);
      app.ports.clearHeatBoost.unsubscribe(onClearHeatBoost);
      window.removeEventListener("focus", onFocus);
    };
  }, [scriptReady, flags]);

  return (
    <>
      <Script src="/elm/board.js" strategy="afterInteractive" onReady={() => setScriptReady(true)} />
      <div ref={holderRef} />
    </>
  );
}
