import RoadStatic from "@/components/road/RoadStatic";
import RoadClient from "@/components/road/RoadClient";
import CampusCanvas from "@/components/road/CampusCanvas";
import { listEvents } from "@/lib/domains/events";
import { BUILDINGS } from "@/lib/campus";

// Live feed every request: events change by the minute, never cached.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export type BuildingState = "waiting" | "confirmed" | "quiet";

/** Derive per-building state from real events (server-side, passed to client). */
function buildingStates(events: any[]): Record<string, BuildingState> {
  const states: Record<string, BuildingState> = {};
  for (const b of BUILDINGS) states[b.id] = "quiet";
  for (const ev of events) {
    const building = buildingForEvent(ev);
    if (!building) continue;
    if (String(ev.status).toLowerCase() === "verified") {
      states[building] = "confirmed";
    } else if (String(ev.status).toLowerCase() === "pending") {
      if (states[building] !== "confirmed") states[building] = "waiting";
    }
  }
  return states;
}

/** Heuristic: match an event to a department building via venue/title/scope. */
function buildingForEvent(ev: any): string | null {
  const hay = `${ev.title} ${ev.venue} ${ev.scope_value || ""}`.toLowerCase();
  for (const b of BUILDINGS) {
    if (hay.includes(b.code.toLowerCase()) || hay.includes(b.label.toLowerCase())) return b.id;
  }
  return null;
}

export default async function RoadmapPage() {
  let events: any[] = [];
  try {
    events = await listEvents({ limit: 60 });
  } catch {
    events = [];
  }
  const states = buildingStates(events);

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-2 py-4">
        <div>
          <p className="kicker text-ion-primary">the campus</p>
          <h1 className="mt-1 font-display text-4xl leading-none tracking-tight text-plasma sm:text-5xl">Campus road.</h1>
          <p className="mt-2 font-mono text-[11px] tracking-wide text-plasma/50">Tap a building, pick your level, check the notices.</p>
        </div>
      </div>
      <div className="road-frame relative min-h-[120vh] overflow-hidden px-2">
        <RoadStatic />
        <RoadClient events={events} />
      </div>
      <div className="mt-8 border-l border-ion-primary/40 pl-4">
        <h2 className="font-display text-lg tracking-tight text-plasma">The campus, drawn.</h2>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-plasma/60">
          One road, every department. Tap a building on the map above to see the notices for your level.
        </p>
        <div className="mt-4">
          <CampusCanvas />
        </div>
      </div>
    </div>
  );
}
