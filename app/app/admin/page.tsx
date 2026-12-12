"use client";
import { useEffect, useState } from "react";
import CreatorWalkthrough from "@/components/CreatorWalkthrough";

type SystemStatus = {
  database_url_set: boolean;
  database_connected: boolean;
  auth_secret_set: boolean;
  ai_url_set: boolean;
  ai_key_set: boolean;
  ai_model_set: boolean;
  pending_schools: number | null;
  active_disputes: number | null;
};

type StatusRow = { label: string; ok: boolean; hint: string };

function statusRows(s: SystemStatus): StatusRow[] {
  const aiReady = s.ai_url_set && s.ai_key_set && s.ai_model_set;
  return [
    {
      label: "Ledger — Postgres",
      ok: s.database_url_set && s.database_connected,
      hint: s.database_url_set
        ? "DATABASE_URL is set but the ledger did not answer — check the connection string, then redeploy."
        : "Set DATABASE_URL on Vercel (Production + Preview), then redeploy.",
    },
    {
      label: "Session signing",
      ok: s.auth_secret_set,
      hint: "Set AUTH_SECRET on Vercel (Production + Preview), then redeploy.",
    },
    {
      label: "AI tutor — provider",
      ok: aiReady,
      hint: "Set AI_API_URL, AI_API_KEY and AI_MODEL on Vercel when you want the campus AI tutor (TOM-12).",
    },
  ];
}

export default function AdminPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [system, setSystem] = useState<SystemStatus | null>(null);
  const [paused, setPaused] = useState(false);

  async function load() {
    try {
      const r = await fetch("/api/logs?limit=100");
      const j = await r.json();
      if (j.ok) setLogs(j.logs);
    } catch {}
  }

  useEffect(() => {
    fetch("/api/admin/system")
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok) setSystem(j.system);
      })
      .catch(() => {});
    load();
    if (paused) return;
    const iv = setInterval(load, 3000);
    return () => clearInterval(iv);
  }, [paused]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 pb-24">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-black">Admin · campus desk</h1>
        <CreatorWalkthrough />
      </div>
      {system && (
        <section className="mt-3 border-[3px] border-ink bg-paper-2 p-4 shadow-brutal-sm" aria-labelledby="system-title">
          <h2 id="system-title" className="font-display text-base">
            System status
          </h2>
          <p className="mt-1 font-mono text-[11px] text-ink/60">
            What the campus runs on. Values never leave the server — only whether each thing is set.
          </p>
          <ul className="mt-3 space-y-2">
            {statusRows(system).map((row) => (
              <li key={row.label} className="flex items-start gap-3">
                <span
                  className={`shrink-0 rounded-brutal border-2 border-ink px-2.5 py-1 text-center font-mono text-[10px] font-bold uppercase tracking-[0.08em] ${
                    row.ok ? "bg-lime text-ink-2" : "bg-coral text-ink-2"
                  }`}
                >
                  {row.ok ? "configured" : "missing"}
                </span>
                <div>
                  <p className="text-sm font-bold">{row.label}</p>
                  {!row.ok && <p className="mt-0.5 text-[13px] leading-5 text-ink/60">{row.hint}</p>}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 font-mono text-[11px] text-ink/55">
            {system.pending_schools === null
              ? "Ledger counts unavailable."
              : `${system.pending_schools} pending schools · ${system.active_disputes} active disputes`}
          </p>
        </section>
      )}
      <div className="mt-8 flex items-center justify-between">
        <h2 className="font-display text-base">Event log</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setPaused(!paused)}
            className="rounded-full border border-sky/30 bg-paper-2 px-3 py-1 text-xs font-bold"
          >
            {paused ? "Resume" : "Pause"}
          </button>
          <button onClick={load} className="rounded-full border border-sky/30 bg-paper-2 px-3 py-1 text-xs font-bold">
            Refresh
          </button>
        </div>
      </div>
      <p className="mt-1 font-mono text-[11px] text-ink/65">{paused ? "paused" : "live"} · last {logs.length} events</p>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-sky/20 bg-paper-2">
        <table className="w-full font-mono text-[11px]">
          <thead>
            <tr className="text-left text-ink/65">
              <th className="p-2">Time</th>
              <th className="p-2">Method</th>
              <th className="p-2">Path</th>
              <th className="p-2">Status</th>
              <th className="p-2">Message</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l, i) => (
              <tr key={i} className="border-t border-sky/10">
                <td className="p-2">{String(l.at).slice(11, 19)}</td>
                <td className="p-2">{l.method}</td>
                <td className="p-2">{l.path}</td>
                <td className="p-2">{l.status}</td>
                <td className="p-2">{l.message}</td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-ink/65">
                  No errors logged. Quiet is good.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-4">
        <a href="/app/admin/creator" className="text-sm font-bold text-accent">
          Schools & disputes →
        </a>
      </p>
    </div>
  );
}
