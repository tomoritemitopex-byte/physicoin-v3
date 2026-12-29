"use client";
import { useEffect, useState } from "react";

export default function CreatorPage() {
  const [schools, setSchools] = useState<any[]>([]);
  const [disputes, setDisputes] = useState<any[]>([]);
  const [tab, setTab] = useState<"schools" | "disputes">("schools");
  const [msg, setMsg] = useState("");

  async function load() {
    try {
      const [s, d] = await Promise.all([
        fetch("/api/schools?status=pending").then((r) => r.json()),
        fetch("/api/schools/disputes?status=active").then((r) => r.json()),
      ]);
      if (s.ok) setSchools(s.schools);
      if (d.ok) setDisputes(d.disputes);
    } catch {}
  }

  useEffect(() => {
    load();
  }, []);

  async function reviewSchool(id: string, status: "verified" | "rejected") {
    let reviewer_id = "";
    try {
      reviewer_id = JSON.parse(localStorage.getItem("physi_profile") || "{}")?.id || "";
    } catch {}
    const r = await fetch("/api/schools", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, status, reviewer_id }),
    });
    const j = await r.json();
    setMsg(j.ok ? `${status}` : j.message || "Failed.");
    load();
  }

  async function resolveDispute(id: string, outcome: string) {
    let resolved_by = "";
    try {
      resolved_by = JSON.parse(localStorage.getItem("physi_profile") || "{}")?.id || "";
    } catch {}
    const r = await fetch("/api/schools/disputes", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, outcome, resolved_by }),
    });
    const j = await r.json();
    setMsg(j.ok ? `${outcome}` : j.message || "Failed.");
    load();
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 pb-24">
      <p className="kicker text-ion-primary">Admin</p>
      <h1 className="mt-1 font-display text-3xl leading-none tracking-tight text-plasma sm:text-4xl">
        Schools & disputes<span className="text-ion-secondary">.</span>
      </h1>
      <p className="mt-2 font-mono text-[11px] text-plasma/45">
        {schools.length} pending schools · {disputes.length} active disputes
      </p>

      <div className="mt-4 inline-flex gap-px border border-wire bg-wire">
        {(["schools", "disputes"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 font-mono text-[11px] transition-colors ${
              tab === t ? "bg-ion-primary text-void-bg" : "bg-void-lattice text-plasma/60 hover:text-plasma"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      {msg && <p className="mt-2 font-mono text-[11px] text-plasma/50">{msg}</p>}

      {tab === "schools" && (
        <div className="mt-4 space-y-2">
          {schools.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 border border-wire bg-void-lattice/70 p-3.5">
              <div>
                <p className="text-sm font-semibold text-plasma">{s.name}</p>
                <p className="font-mono text-[11px] text-plasma/45">{s.department_count} departments</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => reviewSchool(s.id, "verified")}
                  className="min-h-[36px] border border-ion-primary px-3 font-mono text-[11px] text-ion-primary transition-colors hover:bg-ion-primary hover:text-void-bg"
                >
                  ✓ Accept
                </button>
                <button
                  onClick={() => reviewSchool(s.id, "rejected")}
                  className="min-h-[36px] border border-ion-secondary px-3 font-mono text-[11px] text-ion-secondary transition-colors hover:bg-ion-secondary hover:text-plasma"
                >
                  ✕ Reject
                </button>
              </div>
            </div>
          ))}
          {schools.length === 0 && <p className="border border-dashed border-wire px-4 py-6 text-center font-mono text-[11px] text-plasma/40">No pending schools.</p>}
        </div>
      )}
      {tab === "disputes" && (
        <div className="mt-4 space-y-2">
          {disputes.map((d) => (
            <div key={d.id} className="border border-wire bg-void-lattice/70 p-3.5">
              <p className="font-mono text-[11px] text-plasma/45">{d.id.slice(0, 8)} · {d.dispute_type}</p>
              <div className="mt-2.5 flex gap-2">
                <button
                  onClick={() => resolveDispute(d.id, "resolved_a_wins")}
                  className="min-h-[36px] border border-wire px-3 font-mono text-[11px] text-plasma/70 transition-colors hover:border-ion-primary hover:text-ion-primary"
                >
                  A wins
                </button>
                <button
                  onClick={() => resolveDispute(d.id, "resolved_b_wins")}
                  className="min-h-[36px] border border-wire px-3 font-mono text-[11px] text-plasma/70 transition-colors hover:border-ion-primary hover:text-ion-primary"
                >
                  B wins
                </button>
              </div>
            </div>
          ))}
          {disputes.length === 0 && <p className="border border-dashed border-wire px-4 py-6 text-center font-mono text-[11px] text-plasma/40">No active disputes.</p>}
        </div>
      )}
      <p className="mt-5 font-mono text-[10px] leading-relaxed text-plasma/35">
        Burns: 30% destroyed · 5% to resolver · 70% to winner&apos;s creator.
      </p>
    </div>
  );
}
