import CampusCanvas from "@/components/road/CampusCanvas";
import { listEvents } from "@/lib/domains/events";
import { DataReadout } from "@/components/ui-test/DataReadout";

export const dynamic = "force-dynamic";

export default async function GamePage() {
  let events: any[] = [];
  try {
    events = await listEvents({ limit: 12 });
  } catch {}
  const verified = events.filter((e) => e.status === "verified").length;
  const pending = events.length - verified;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 pb-24 lg:pb-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker text-ion-primary">The campus game</p>
          <h1 className="mt-1 font-display text-4xl leading-none tracking-tight text-plasma sm:text-5xl">
            Build the city <span className="text-plasma/40">by fixing the timetable.</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-plasma/60">
            Every verified slip builds a building. Every block builds the chain. Money and help, one tap — the mining
            is invisible.
          </p>
        </div>
        <div className="flex gap-px bg-wire">
          <div className="bg-void-lattice/80 px-4 py-2.5">
            <DataReadout label="Verified" value={verified} tone="primary" />
          </div>
          <div className="bg-void-lattice/80 px-4 py-2.5">
            <DataReadout label="Pending" value={pending} tone="secondary" />
          </div>
          <div className="bg-void-lattice/80 px-4 py-2.5">
            <DataReadout label="Slips" value={events.length} tone="plasma" />
          </div>
        </div>
      </div>

      <div className="relative mt-6 overflow-hidden border border-wire bg-void shadow-[0_0_40px_rgba(0,240,255,0.05)_inset]">
        <CampusCanvas />
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-2">
          <div className="border border-wire bg-void/90 px-4 py-2.5 backdrop-blur">
            <p className="font-display text-sm text-plasma">Tap a glowing hall to post</p>
            <p className="mt-0.5 font-mono text-[10px] tracking-[0.06em] text-plasma/45">
              weighted quorum · confirmed · 1 $PHY · city grows
            </p>
          </div>
          <div className="ml-auto hidden border border-ion-primary/50 bg-ion-primary/10 px-4 py-2.5 font-mono text-[11px] text-ion-primary backdrop-blur sm:block">
            Game + money + help
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-px bg-wire sm:grid-cols-3">
        <div className="bg-void-lattice/80 p-5">
          <p className="font-mono text-[10px] tracking-[0.08em] text-ion-primary">Play</p>
          <h3 className="mt-1.5 font-display text-lg tracking-tight text-plasma">One hand, 20s</h3>
          <p className="mt-2 text-sm leading-relaxed text-plasma/60">
            Tap your hall, pick the time, pin the slip. Works offline — the queue syncs when you are back.
          </p>
        </div>
        <div className="bg-void-lattice/80 p-5">
          <p className="font-mono text-[10px] tracking-[0.08em] text-plasma/40">Earn</p>
          <h3 className="mt-1.5 font-display text-lg tracking-tight text-plasma">Quorum reached = confirmed</h3>
          <p className="mt-2 text-sm leading-relaxed text-plasma/60">
            Confirmation pays 1 $PHY to your handle when actually paid. The proof runs behind the post, not in your
            face.
          </p>
        </div>
        <div className="bg-void-lattice/80 p-5">
          <p className="font-mono text-[10px] tracking-[0.08em] text-ion-secondary">Help</p>
          <h3 className="mt-1.5 font-display text-lg tracking-tight text-plasma">Never trek wrong</h3>
          <p className="mt-2 text-sm leading-relaxed text-plasma/60">
            The Road glows where help is needed. You are not farming points — you are saving someone a wasted trip.
          </p>
        </div>
      </div>
    </div>
  );
}
