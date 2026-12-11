import RoadCandyPath from "@/components/road/RoadCandyPath";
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
    <div className="mx-auto max-w-[1280px] px-4 pb-24 lg:pb-10">
      <div className="flex flex-wrap items-end justify-between gap-2 py-5">
        <div>
          <p className="kicker text-brick">the campus</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">CAMPUS ROAD.</h1>
          <p className="mt-2 text-[15px] text-ink/65">Walk the trail stop by stop — clear a hall, earn your stars.</p>
        </div>
      </div>
      <div className="relative min-h-[120vh] overflow-hidden border-[3px] border-ink bg-paper-2 px-2 shadow-brutal">
        <RoadCandyPath />
        <RoadClient events={events} />
      </div>
      <div className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-display text-xl">The campus, drawn.</h2>
          <a
            href="/app/estate"
            className="rounded-brutal border-2 border-ink bg-ink-2 px-3 py-1.5 font-mono text-[12px] font-bold text-ink shadow-brutal-sm hover:bg-[#1d2c3c]"
          >
            ⌂ walk the estate
          </a>
        </div>
        <p className="mt-1 text-sm leading-6 text-ink/70">
          One road, every department. Tap a building on the map above to see the notices for your level.
        </p>
        <div className="mt-4">
          <CampusCanvas />
        </div>
      </div>
    </div>
  );
}
