"use client";
import { useEffect, useState } from "react";
import { WireBox } from "@/components/ui-test/WireBox";
import { DataReadout } from "@/components/ui-test/DataReadout";

type TeleRound = {
  round: number;
  tx_count: number;
  subs: number;
  bar: number;
  difficulty: number;
  barCap: number;
  lattice_order: number;
  winning_score: number | null;
  winning_ticket: string | null;
  ticket_prefix: string | null;
  prev_hash: string | null;
  tx_root: string | null;
  status: string;
};
type Flags = { SATURATED: boolean; BAR_MAX: boolean; LATTICE_STALL: boolean; detail: { saturatedWindow: number[] | null; barMaxRounds: number[]; stallReason: string | null } };

const CACHE_KEY = "physi_telemetry_cache";
const CACHE_AT = "physi_telemetry_at";

function Spark({ vals, color }: { vals: number[]; color: string }) {
  if (vals.length < 2) return <span className="font-mono text-[11px] text-plasma/30">—</span>;
  const w = 84, h = 22, pad = 2;
  const min = Math.min(...vals), max = Math.max(...vals);
  const range = max - min || 1;
  const pts = vals.map((v, i) => {
    const x = pad + (i / (vals.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / range) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="overflow-visible">
      <polyline fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" points={pts} opacity={0.95} />
      {vals.map((v, i) => {
        const x = pad + (i / (vals.length - 1)) * (w - pad * 2);
        const y = h - pad - ((v - min) / range) * (h - pad * 2);
        return <circle key={i} cx={x} cy={y} r="1.3" fill={color} opacity={0.9} />;
      })}
    </svg>
  );
}

function Pill({ label, active, subtle }: { label: string; active: boolean; subtle?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[10px] tracking-[0.06em] ${
        active
          ? label === "SATURATED"
            ? "border-ion-secondary bg-ion-secondary/15 text-ion-secondary"
            : label === "BAR_MAX"
              ? "border-amber-400/70 bg-amber-400/10 text-amber-300"
              : "border-ion-primary bg-ion-primary/10 text-ion-primary"
          : "border-wire bg-void-lattice/60 text-plasma/45"
      }`}
      title={subtle || label}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-current animate-pulse" : "bg-plasma/25"}`} />
      {label}
      <span className={`ml-1 ${active ? "opacity-70" : "opacity-50"}`}>{active ? "on" : "off"}</span>
    </span>
  );
}

export default function TelemetryPage() {
  const [rounds, setRounds] = useState<TeleRound[]>([]);
  const [flags, setFlags] = useState<Flags>({ SATURATED: false, BAR_MAX: false, LATTICE_STALL: false, detail: { saturatedWindow: null, barMaxRounds: [], stallReason: null } });
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const c = localStorage.getItem(CACHE_KEY);
        const t = localStorage.getItem(CACHE_AT);
        if (c) {
          const j = JSON.parse(c);
          if (!cancelled && j.recentRounds) {
            setRounds(j.recentRounds || j.rounds || []);
            if (j.flags) setFlags(j.flags);
            if (t) setAt(t);
          }
        }
      } catch {}
      try {
        const r = await fetch("/api/telemetry?limit=20", { cache: "no-store" });
        const j = await r.json();
        if (!r.ok || !j.ok) throw new Error(j.message || "telemetry unavailable");
        const list: TeleRound[] = j.recentRounds || j.rounds || [];
        if (!cancelled) {
          setRounds(list);
          if (j.flags) setFlags(j.flags);
          setAt(j.at || new Date().toISOString());
          setOffline(false);
          setErr("");
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(j));
            localStorage.setItem(CACHE_AT, j.at || new Date().toISOString());
          } catch {}
        }
      } catch (e) {
        if (!cancelled) {
          const hasCache = (() => { try { return !!localStorage.getItem(CACHE_KEY); } catch { return false; } })();
          setOffline(true);
          setErr(hasCache ? "" : (e instanceof Error ? e.message : "offline"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    const onOnline = () => load();
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => { cancelled = true; window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); };
  }, []);

  const txVals = [...rounds].sort((a, b) => a.round - b.round).map((r) => r.tx_count);
  const subsVals = [...rounds].sort((a, b) => a.round - b.round).map((r) => r.subs);
  const scoreVals = [...rounds].sort((a, b) => a.round - b.round).map((r) => r.winning_score ?? 0);

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-6 pb-24">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="kicker text-ion-primary">Admin · exit metrics</p>
          <h1 className="mt-1 font-display text-3xl leading-none tracking-tight text-plasma sm:text-4xl">
            Telemetry <span className="text-plasma/35">· 20 rounds</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-plasma/55">
            Structural traffic — tickets grind but slips stall before regulation. One glance, no 50-page table.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Pill label="SATURATED" active={flags.SATURATED} subtle={flags.detail.saturatedWindow ? `3× zero-tx ${flags.detail.saturatedWindow.join("→")}` : "tx==0 ×3 while subs>0"} />
          <Pill label="BAR_MAX" active={flags.BAR_MAX} subtle={flags.detail.barMaxRounds?.length ? `cap hit @ ${flags.detail.barMaxRounds.join(",")}` : "bar hits cap"} />
          <Pill label="LATTICE_STALL" active={flags.LATTICE_STALL} subtle={flags.detail.stallReason || "wins flatline"} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[11px] text-plasma/45">
        <span className={`inline-flex items-center gap-1.5 ${offline ? "text-amber-300" : "text-ion-primary"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${offline ? "bg-amber-300" : "bg-ion-primary animate-pulse"}`} />
          {offline ? "offline — cached" : "live"}
        </span>
        <span className="tabular-nums">{at ? new Date(at).toLocaleTimeString() : ""}</span>
        <button onClick={() => location.reload()} className="border border-wire px-2.5 py-1 text-plasma/65 transition-colors hover:border-ion-primary hover:text-ion-primary">
          Refresh
        </button>
        <a href="/app/admin" className="text-ion-primary underline underline-offset-2">admin log →</a>
      </div>

      {/* sparkline strip */}
      <div className="mt-6 grid grid-cols-1 gap-px bg-wire sm:grid-cols-3">
        <div className="bg-void-lattice/80 p-4">
          <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/40">tx_count · slips per block</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Spark vals={txVals} color="#00F0FF" />
            <span className="font-mono text-xs font-bold tabular-nums text-plasma">{txVals.reduce((a, b) => a + b, 0)} total</span>
          </div>
          <p className="mt-1 font-mono text-[10px] text-plasma/30">0 = empty block</p>
        </div>
        <div className="bg-void-lattice/80 p-4">
          <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/40">subs · tickets per round</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Spark vals={subsVals} color="#7000FF" />
            <span className="font-mono text-xs font-bold tabular-nums text-plasma">{subsVals.reduce((a, b) => a + b, 0)} grinds</span>
          </div>
          <p className="mt-1 font-mono text-[10px] text-plasma/30">tickets grind but no slips = saturated</p>
        </div>
        <div className="bg-void-lattice/80 p-4">
          <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/40">winning_score · lattice health</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Spark vals={scoreVals} color="#FFC857" />
            <span className="font-mono text-xs font-bold tabular-nums text-plasma">{scoreVals.length ? `min ${Math.min(...scoreVals)}` : "—"}</span>
          </div>
          <p className="mt-1 font-mono text-[10px] text-plasma/30">flatline = no puzzle progress</p>
        </div>
      </div>

      {/* flag detail banner */}
      {(flags.SATURATED || flags.BAR_MAX || flags.LATTICE_STALL) && (
        <div className="mt-3 border border-amber-400/30 bg-amber-400/5 px-4 py-3 font-mono text-[11px] leading-relaxed text-amber-200">
          {flags.SATURATED && <span className="mr-3">SATURATED{flags.detail.saturatedWindow ? ` @ ${flags.detail.saturatedWindow.join("→")}` : ""} — tickets flow, slips don&apos;t.</span>}
          {flags.BAR_MAX && <span className="mr-3">BAR_MAX{flags.detail.barMaxRounds?.length ? ` @ #${flags.detail.barMaxRounds.slice(0, 3).join(",#")}` : ""} — bar at cap, eligibility maxed.</span>}
          {flags.LATTICE_STALL && <span>LATTICE_STALL{flags.detail.stallReason ? ` — ${flags.detail.stallReason}` : ""}</span>}
        </div>
      )}

      {/* compact table */}
      <WireBox label="Rounds" tag="Compact table" className="mt-4 p-0">
        <div className="overflow-x-auto">
          <table className="w-full font-mono text-[11px]">
            <thead>
              <tr className="border-b border-wire text-left text-plasma/35">
                <th className="p-2.5 pl-4 font-normal">round</th>
                <th className="p-2.5 font-normal">tx</th>
                <th className="p-2.5 font-normal">subs</th>
                <th className="p-2.5 font-normal">bar</th>
                <th className="p-2.5 font-normal">order</th>
                <th className="p-2.5 font-normal">score</th>
                <th className="p-2.5 font-normal">ticket</th>
                <th className="p-2.5 pr-4 font-normal">prev_hash</th>
              </tr>
            </thead>
            <tbody>
              {loading && rounds.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-plasma/40">Syncing…</td></tr>
              ) : rounds.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-plasma/40">{err || "No rounds yet — genesis pending."}</td></tr>
              ) : rounds.map((r) => (
                <tr key={r.round} className="border-t border-wire/60 text-plasma/70">
                  <td className="p-2.5 pl-4 font-bold tabular-nums text-plasma">#{r.round}</td>
                  <td className={`p-2.5 tabular-nums ${r.tx_count === 0 ? "text-amber-300" : "text-ion-primary"}`}>{r.tx_count}</td>
                  <td className={`p-2.5 tabular-nums ${r.subs > 0 && r.tx_count === 0 ? "font-bold text-ion-secondary" : ""}`}>{r.subs}</td>
                  <td className="p-2.5 tabular-nums">{r.bar}<span className="text-plasma/30">/{r.barCap}</span>{r.bar >= r.barCap && <span className="ml-1 border border-amber-400/40 px-1 py-0.5 text-[9px] text-amber-300">cap</span>}</td>
                  <td className="p-2.5 tabular-nums">{r.lattice_order}</td>
                  <td className="p-2.5 tabular-nums">{r.winning_score ?? "—"}</td>
                  <td className="p-2.5" title={r.winning_ticket || ""}>{r.ticket_prefix ? `0x${r.ticket_prefix}…` : "—"}</td>
                  <td className="p-2.5 pr-4">
                    {r.prev_hash ? (
                      <a href={`/api/rounds?round=${r.round}`} className="text-plasma/60 underline decoration-wire hover:text-ion-primary" title={r.prev_hash}>
                        {r.prev_hash === "GENESIS" ? "GENESIS" : `${r.prev_hash.slice(0, 6)}…${r.prev_hash.slice(-4)}`}
                      </a>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </WireBox>
      <p className="mt-3 font-mono text-[10px] text-plasma/30">offline-first · cached to localStorage — {offline ? "showing cached" : "live"} · prev_hash links to round.</p>
    </div>
  );
}
