"use client";
import { useEffect, useState } from "react";
import { WireBox } from "@/components/ui-test/WireBox";
import { DataReadout } from "@/components/ui-test/DataReadout";

export default function AdminPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [paused, setPaused] = useState(false);

  async function load() {
    try {
      const r = await fetch("/api/logs?limit=100");
      const j = await r.json();
      if (j.ok) setLogs(j.logs);
    } catch {}
  }

  useEffect(() => {
    load();
    if (paused) return;
    const iv = setInterval(load, 3000);
    return () => clearInterval(iv);
  }, [paused]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="kicker text-ion-primary">Admin</p>
          <h1 className="mt-1 font-display text-3xl leading-none tracking-tight text-plasma sm:text-4xl">
            Event log<span className="text-ion-secondary">.</span>
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setPaused(!paused)}
            className={`border px-3 py-1.5 font-mono text-[11px] transition-colors ${
              paused ? "border-ion-secondary text-ion-secondary" : "border-wire text-plasma/60 hover:text-plasma"
            }`}
          >
            {paused ? "Resume" : "Pause"}
          </button>
          <button onClick={load} className="border border-wire px-3 py-1.5 font-mono text-[11px] text-plasma/60 transition-colors hover:text-plasma">
            Refresh
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <span className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${paused ? "text-plasma/40" : "text-ion-primary"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${paused ? "bg-plasma/30" : "bg-ion-primary animate-pulse"}`} />
          {paused ? "paused" : "live"}
        </span>
        <DataReadout label="Events" value={logs.length} tone="plasma" />
      </div>

      <WireBox label="API log" tag="Last 100" className="mt-4 p-0">
        <div className="overflow-x-auto">
          <table className="w-full font-mono text-[11px]">
            <thead>
              <tr className="border-b border-wire text-left text-plasma/40">
                <th className="p-2.5 pl-4 font-normal">Time</th>
                <th className="p-2.5 font-normal">Method</th>
                <th className="p-2.5 font-normal">Path</th>
                <th className="p-2.5 font-normal">Status</th>
                <th className="p-2.5 pr-4 font-normal">Message</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l, i) => (
                <tr key={i} className="border-b border-wire/60">
                  <td className="p-2.5 pl-4 tabular-nums text-plasma/50">{String(l.at).slice(11, 19)}</td>
                  <td className="p-2.5 text-plasma/70">{l.method}</td>
                  <td className="p-2.5 text-plasma/80">{l.path}</td>
                  <td className={`p-2.5 tabular-nums ${Number(l.status) >= 400 ? "text-ion-secondary" : "text-ion-primary"}`}>{l.status}</td>
                  <td className="p-2.5 pr-4 text-plasma/50">{l.message}</td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-plasma/40">
                    No errors logged. Quiet is good.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </WireBox>

      <div className="mt-4 flex flex-wrap gap-4 font-mono text-[11px]">
        <a href="/app/admin/creator" className="text-ion-primary underline underline-offset-2">
          Schools & disputes →
        </a>
        <a href="/app/admin/telemetry" className="text-ion-primary underline underline-offset-2">
          Telemetry →
        </a>
      </div>
    </div>
  );
}
