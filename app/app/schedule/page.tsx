import Link from "next/link";
import { currentSchedule } from "@/lib/domains/schedule";
import { WireBox } from "@/components/ui-test/WireBox";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function pretty(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default async function SchedulePage() {
  let data: any = { cells: [], version: null, pending_swaps: [], pending_count: 0 };
  try {
    data = await currentSchedule();
  } catch {
    data = { cells: [], version: null, pending_swaps: [], pending_count: 0 };
  }
  const swaps: any[] = Array.isArray(data.pending_swaps) ? data.pending_swaps : [];
  const order = Number(data.lattice_order) || 6;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 pb-24">
      <p className="kicker text-ion-primary">Timetable</p>
      <h1 className="mt-1 font-display text-4xl leading-none tracking-tight text-plasma sm:text-5xl">
        What&apos;s on<span className="text-ion-secondary">.</span>
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-plasma/60">
        The timetable your cohort agreed on. Every confirmed venue change makes a new version — so nobody can quietly
        move a class and pretend it was always there.
      </p>

      {swaps.length > 0 && (
        <section className="mt-8">
          <div className="flex items-center justify-between gap-2 border-b border-wire pb-3">
            <h2 className="font-display text-lg tracking-tight text-plasma">Waiting for a vote</h2>
            <span className="border border-ion-secondary/40 bg-ion-secondary/10 px-2 py-0.5 font-mono text-[11px] tabular-nums text-ion-secondary">{swaps.length}</span>
          </div>
          <div className="mt-3 space-y-2">
            {swaps.slice(0, 6).map((s) => (
              <div key={s.id} className="border border-wire bg-void-lattice/60 p-4">
                <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/40">
                  {s.period}
                  {s.from_venue ? ` · was ${s.from_venue}` : ""}
                  {s.created_at ? ` · ${pretty(s.created_at)}` : ""}
                </p>
                <p className="mt-1 font-display text-[18px] leading-tight text-plasma">→ {s.venue}</p>
                {s.note && <p className="mt-1 text-sm leading-relaxed text-plasma/60">{s.note}</p>}
              </div>
            ))}
          </div>
          <Link href="/app" className="ion-btn ion-btn--secondary mt-3 min-h-[44px] w-full sm:w-auto">
            Vote on what moved →
          </Link>
        </section>
      )}

      {data.version === null ? (
        <WireBox label="Timetable" tag="No version yet" className="mt-8 p-0">
          <div className="p-8 text-center">
            <p className="font-display text-2xl tracking-tight text-plasma">No timetable yet.</p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-plasma/60">
              Nothing has been confirmed. Post the first venue change — weighted quorum mints version 1.
            </p>
            <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
              <Link href="/app/board" className="ion-btn min-h-[44px]">
                Post a venue change →
              </Link>
              <Link href="/app/mining" className="ion-btn ion-btn--secondary min-h-[44px]">
                Mine the first block
              </Link>
            </div>
          </div>
        </WireBox>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="border border-ion-primary/40 bg-ion-primary/5 px-2.5 py-1 font-mono text-[10px] tracking-[0.06em] text-ion-primary">Version {data.version}</span>
            <span className="border border-wire px-2.5 py-1 font-mono text-[10px] tracking-[0.06em] text-plasma/60">{order}×{order}</span>
            <span className="border border-wire px-2.5 py-1 font-mono text-[10px] tracking-[0.06em] text-plasma/60">Score {data.score}</span>
            <span className="border border-wire px-2.5 py-1 font-mono text-[10px] tracking-[0.06em] text-plasma/60">By {data.winner || "genesis"}</span>
          </div>

          <div className="-mx-4 mt-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            <div
              className="grid min-w-[560px] gap-2 border border-wire bg-void-lattice/60 p-2"
              style={{ gridTemplateColumns: `repeat(${order}, minmax(0, 1fr))` }}
            >
              {data.cells.map((c: any) => (
                <div key={`${c.row}-${c.col}`} className="border border-wire bg-void p-2.5 text-center transition-colors hover:border-ion-primary/40">
                  <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/40">{c.period}</p>
                  <p className="mt-1 truncate font-display text-[13px] leading-tight text-plasma" title={c.hall}>
                    {c.hall}
                  </p>
                  <p className="mt-1 truncate font-mono text-[10px] text-plasma/50">{c.level}</p>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-2 font-mono text-[10px] tracking-[0.06em] text-plasma/40 sm:hidden">swipe the grid →</p>
          <p className="mt-3 font-mono text-[10px] tracking-[0.06em] text-plasma/40">
            one hall per period · no double-booking
          </p>
        </>
      )}
    </div>
  );
}
