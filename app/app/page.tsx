import Link from "next/link";
import { listEvents } from "@/lib/domains/events";
import { getTally } from "@/lib/domains/votes";
import { currentRound } from "@/lib/domains/rounds";
import LiveVote from "@/components/ui/LiveVote";
import HandleCard from "@/components/tally/HandleCard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function todayInLagos(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
}

function dayOf(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  if (iso instanceof Date) return iso.toISOString().slice(0, 10);
  return String(iso).slice(0, 10);
}

function relTime(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  const t = iso instanceof Date ? iso.getTime() : Date.parse(String(iso));
  if (Number.isNaN(t)) return "";
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs > 1 ? "s" : ""} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

function clock(t: string | null | undefined): string {
  const s = String(t || "").slice(0, 5);
  if (!/^\d\d:\d\d$/.test(s)) return "";
  const h = Number(s.slice(0, 2));
  const m = s.slice(3);
  return `${h % 12 === 0 ? 12 : h % 12}:${m}${h < 12 ? "am" : "pm"}`;
}

type Row = {
  id: string;
  title: string;
  venue: string;
  event_date: string | Date;
  event_time: string;
  status: string;
  created_at: string | Date;
  severity: string | null;
  required_points: string | number;
  block_round?: number | null;
  scope_value?: string | null;
};

function EventRow({ e, showWhen }: { e: Row; showWhen: "now" | "next" | "past" }) {
  const done = e.status === "verified";
  const when =
    showWhen === "now"
      ? clock(e.event_time)
      : showWhen === "past"
        ? relTime(e.created_at)
        : `${dayOf(e.event_date)} · ${clock(e.event_time)}`;
  return (
    <div className="tally-card-flat px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[18px] font-semibold leading-[1.12] text-ink">{e.title}</p>
          <p className="mt-1 font-mono text-[10px] leading-relaxed text-muted">
            {e.venue}
            {when ? ` · ${when}` : ""}
            {e.scope_value ? ` · ${e.scope_value}` : ""}
          </p>
        </div>
        <span className={`tally-tag shrink-0 ${done ? "tally-tag-sage" : "tally-tag-oxide"}`}>
          {done ? "✓ CONFIRMED" : "PENDING"}
        </span>
      </div>
    </div>
  );
}

export default async function LivePage() {
  let all: Row[] = [];
  let voteEvent: Row | null = null;
  let tally: any = null;
  let round: any = null;

  try {
    all = (await listEvents({ limit: 60 })) as Row[];
  } catch {
    all = [];
  }
  try {
    const pending = all.filter((e) => e.status === "pending");
    voteEvent = pending[0] ?? null;
    if (voteEvent) tally = await getTally(voteEvent.id);
  } catch {
    voteEvent = null;
    tally = null;
  }
  try {
    round = await currentRound();
  } catch {
    round = null;
  }

  const today = todayInLagos();
  const now = all
    .filter((e) => dayOf(e.event_date) === today)
    .sort((a, b) => String(a.event_time).localeCompare(String(b.event_time)));
  const next = all
    .filter((e) => dayOf(e.event_date) > today)
    .sort((a, b) => `${dayOf(a.event_date)} ${a.event_time}`.localeCompare(`${dayOf(b.event_date)} ${b.event_time}`))
    .slice(0, 5);
  const confirmed = all
    .filter((e) => e.status === "verified")
    .sort((a, b) => {
      const ta = a.created_at instanceof Date ? a.created_at.getTime() : Date.parse(String(a.created_at));
      const tb = b.created_at instanceof Date ? b.created_at.getTime() : Date.parse(String(b.created_at));
      return (tb || 0) - (ta || 0);
    })
    .slice(0, 3);

  const nothingAtAll = all.length === 0;

  return (
    <div className="tally-stage tally-scene mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker stage-kicker">CAMPUS LIVE / FEED</p>
          <h1 className="mt-1.5 font-display text-[46px] font-bold leading-[0.9] tracking-[-0.03em] text-ink sm:text-[64px]">
            WHAT MOVED.
          </h1>
          <p className="mt-2 max-w-[560px] text-sm leading-relaxed text-paper2/75">
            Say yes if you saw it too — real weight reaches quorum, then a block can seal it.
          </p>
        </div>
        {round && (
          <div className="rounded-[2px] border border-white/15 bg-[#1b1410] px-4 py-2.5 text-right shadow-[0_14px_30px_rgba(0,0,0,.4)]">
            <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-ink">ROUND {round.round}</p>
            <p className="mt-1 font-mono text-[12px] text-ink">
              {Math.floor(Math.max(0, Number(round.ends_in_secs) || 0) / 60)}:
              {String(Math.max(0, Number(round.ends_in_secs) || 0) % 60).padStart(2, "0")} LEFT
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="min-w-0">
          {voteEvent && tally ? (
            <LiveVote event={voteEvent as any} tally={tally} roundNumber={round?.round ?? null} />
          ) : (
            <div className="tally-card-cobalt tally-rise mt-6 p-5 sm:p-6">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink">EMPTY STATE / QUIET DAY</p>
              <h2 className="mt-2 font-display text-[26px] font-bold leading-none text-ink sm:text-[32px]">
                {nothingAtAll ? "NOBODY HAS POSTED YET." : "NOTHING IS WAITING."}
              </h2>
              <p className="mt-2 max-w-[42ch] text-sm leading-relaxed text-ink">
                {nothingAtAll ? "Post the first venue change." : "Every change is confirmed or dropped."}
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <Link href="/app/board" className="tally-btn w-full sm:w-auto">
                  POST A VENUE CHANGE
                </Link>
                <Link href="/app/schedule" className="tally-btn tally-btn-secondary w-full sm:w-auto">
                  SEE THE TIMETABLE
                </Link>
              </div>
            </div>
          )}

          {confirmed.length > 0 && (
            <section className="mt-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink">JUST CONFIRMED</h2>
                <Link href="/app/rounds" className="font-mono text-[10px] uppercase tracking-[0.06em] text-accent underline">
                  THE CHAIN →
                </Link>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {confirmed.map((e) => (
                  <div key={e.id} className="tally-card-flat p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-sage-ink">✓ CONFIRMED</span>
                      <span className="font-mono text-[9px] text-muted">
                        {e.block_round != null ? `SEALED · BLOCK #${e.block_round}` : "AWAITING BLOCK"}
                      </span>
                    </div>
                    <p className="mt-1.5 font-display text-[18px] font-semibold leading-[1.12] text-ink">{e.title}</p>
                    <p className="mt-1 font-mono text-[9px] leading-relaxed text-muted">
                      {e.venue} · {clock(e.event_time)} · {dayOf(e.event_date)}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {now.length > 0 && (
            <section className="mt-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink">HAPPENING TODAY</h2>
                <span className="tally-tag">{now.length}</span>
              </div>
              <div className="mt-3 space-y-2.5">
                {now.map((e) => (
                  <EventRow key={e.id} e={e} showWhen="now" />
                ))}
              </div>
            </section>
          )}

          {next.length > 0 && (
            <section className="mt-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink">NEXT UP</h2>
                <Link href="/app/schedule" className="font-mono text-[10px] text-accent underline">
                  Timetable
                </Link>
              </div>
              <div className="mt-3 space-y-2.5">
                {next.map((e) => (
                  <EventRow key={e.id} e={e} showWhen="next" />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <HandleCard />
          <div className="tally-card-flat tally-rise p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">THE THREE TRUTHS</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="border border-border bg-paper px-2 py-3">
                <p className="font-display text-[28px] font-bold leading-none text-primary">01</p>
                <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.08em] text-ink">VOTE</p>
              </div>
              <div className="border border-border bg-paper px-2 py-3">
                <p className="font-display text-[28px] font-bold leading-none text-accent">02</p>
                <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.08em] text-ink">CONFIRM</p>
              </div>
              <div className="border border-border bg-paper px-2 py-3">
                <p className="font-display text-[28px] font-bold leading-none text-sage-ink">03</p>
                <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.08em] text-ink">SEAL</p>
              </div>
            </div>
            <p className="mt-3 font-mono text-[8px] uppercase tracking-[0.1em] text-muted">Voting confirms · mining seals</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
