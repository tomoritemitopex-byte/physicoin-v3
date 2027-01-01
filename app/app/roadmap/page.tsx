import RoadClient from "@/components/road/RoadClient";
import { listEvents } from "@/lib/domains/events";
import { BUILDINGS } from "@/lib/campus";

// Live feed every request: events change by the minute, never cached.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export type BuildingState = "waiting" | "confirmed" | "quiet";

function buildingForEvent(ev: any): string | null {
  const hay = `${ev.title} ${ev.venue} ${ev.scope_value || ""}`.toLowerCase();
  for (const b of BUILDINGS) {
    if (hay.includes(b.code.toLowerCase()) || hay.includes(b.label.toLowerCase())) return b.id;
  }
  return null;
}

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

export default async function RoadmapPage() {
  let events: any[] = [];
  try {
    events = await listEvents({ limit: 60 });
  } catch {
    events = [];
  }
  const states = buildingStates(events);
  const cleared = BUILDINGS.filter((b) => states[b.id] === "confirmed").length;

  return (
    <div className="tally-stage min-h-screen">
      <div className="tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="kicker stage-kicker">THE CAMPUS / ROAD</p>
            <h1 className="mt-1.5 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[66px]">
              CAMPUS ROAD.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-paper2/75">
              Walk the trail stop by stop — clear a hall, earn your stars.
            </p>
          </div>
          <div className="text-right">
            <p className="font-display text-[38px] font-bold leading-[0.9] text-ink">
              {cleared} / {BUILDINGS.length}
            </p>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-paper2/65">HALLS CLEARED</p>
          </div>
        </div>

        <div className="mt-6">
          <RoadClient events={events} />
        </div>
      </div>
    </div>
  );
}
