import type { PageServerLoad } from "./$types";
import { listEvents } from "$lib/server/domains/events";
import { BUILDINGS } from "$lib/campus";

function buildingForEvent(ev: any): string | null {
  const hay = `${ev.title} ${ev.venue} ${ev.scope_value || ""}`.toLowerCase();
  for (const b of BUILDINGS) {
    if (hay.includes(b.code.toLowerCase()) || hay.includes(b.label.toLowerCase())) return b.id;
  }
  return null;
}

function buildingStates(events: any[]): Record<string, "waiting" | "confirmed" | "quiet"> {
  const states: Record<string, "waiting" | "confirmed" | "quiet"> = {};
  for (const b of BUILDINGS) states[b.id] = "quiet";
  for (const ev of events) {
    const building = buildingForEvent(ev);
    if (!building) continue;
    if (String(ev.status).toLowerCase() === "verified") states[building] = "confirmed";
    else if (String(ev.status).toLowerCase() === "pending" && states[building] !== "confirmed") states[building] = "waiting";
  }
  return states;
}

function iso(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  return String(v ?? "");
}

export const load: PageServerLoad = async () => {
  let events: any[] = [];
  try {
    events = ((await listEvents({ limit: 60 })) as any[]) ?? [];
  } catch {
    events = [];
  }
  const states = buildingStates(events);
  const cleared = BUILDINGS.filter((b) => states[b.id] === "confirmed").length;
  return {
    cleared,
    total: BUILDINGS.length,
    events: events.map((e) => ({
      id: String(e.id),
      title: String(e.title),
      venue: String(e.venue),
      event_date: iso(e.event_date),
      event_time: String(e.event_time || ""),
      scope_type: String(e.scope_type || "general"),
      scope_value: e.scope_value ?? null,
      status: String(e.status || ""),
      severity: e.severity ? String(e.severity) : undefined,
      block_round: e.block_round ?? null,
    })),
  };
};
