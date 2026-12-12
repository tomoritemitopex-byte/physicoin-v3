"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type ElmProfileApp = {
  ports: {
    saveProfile: {
      subscribe: (callback: (value: string) => void) => void;
      unsubscribe: (callback: (value: string) => void) => void;
    };
    saveSession: {
      subscribe: (callback: (value: string) => void) => void;
      unsubscribe: (callback: (value: string) => void) => void;
    };
    clearProfile: {
      subscribe: (callback: () => void) => void;
      unsubscribe: (callback: () => void) => void;
    };
    copyToClipboard: {
      subscribe: (callback: (value: string) => void) => void;
      unsubscribe: (callback: (value: string) => void) => void;
    };
    clipboardCopied: {
      send: (value: boolean) => void;
    };
  };
};

type ElmProfileFlags = {
  origin: string;
  session: string;
  storedProfile: unknown;
};

export default function ElmProfile() {
  const holderRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [flags, setFlags] = useState<ElmProfileFlags | null>(null);

  useEffect(() => {
    let storedProfile: unknown = null;
    let session = "";
    try {
      const raw = localStorage.getItem("physi_profile");
      if (raw) storedProfile = JSON.parse(raw);
      session = localStorage.getItem("physi_session") || "";
    } catch {
      storedProfile = null;
      session = "";
    }
    setFlags({ origin: window.location.origin, session, storedProfile });
  }, []);

  useEffect(() => {
    if (!scriptReady || !flags) return;
    const holder = holderRef.current;
    const elm = (window as unknown as {
      Elm?: { Profile: { init: (options: { node: HTMLElement; flags: unknown }) => ElmProfileApp } };
    }).Elm;
    if (!holder || !elm) return;

    const app = elm.Profile.init({ node: holder, flags });

    const onSaveProfile = (value: string) => {
      try {
        localStorage.setItem("physi_profile", value);
      } catch {}
    };
    const onSaveSession = (value: string) => {
      try {
        localStorage.setItem("physi_session", value);
      } catch {}
    };
    const onClearProfile = () => {
      try {
        localStorage.removeItem("physi_profile");
      } catch {}
    };
    const onCopy = (value: string) => {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        navigator.clipboard
          .writeText(value)
          .then(() => app.ports.clipboardCopied.send(true))
          .catch(() => app.ports.clipboardCopied.send(false));
      } else {
        app.ports.clipboardCopied.send(false);
      }
    };

    app.ports.saveProfile.subscribe(onSaveProfile);
    app.ports.saveSession.subscribe(onSaveSession);
    app.ports.clearProfile.subscribe(onClearProfile);
    app.ports.copyToClipboard.subscribe(onCopy);

    return () => {
      app.ports.saveProfile.unsubscribe(onSaveProfile);
      app.ports.saveSession.unsubscribe(onSaveSession);
      app.ports.clearProfile.unsubscribe(onClearProfile);
      app.ports.copyToClipboard.unsubscribe(onCopy);
    };
  }, [scriptReady, flags]);

  return (
    <>
      <Script src="/elm/profile.js" strategy="afterInteractive" onReady={() => setScriptReady(true)} />
      <div ref={holderRef} />
    </>
  );
}
