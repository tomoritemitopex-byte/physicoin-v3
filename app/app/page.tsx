import Link from "next/link";
import { listEvents } from "@/lib/domains/events";
import { getTally } from "@/lib/domains/votes";
import { currentRound } from "@/lib/domains/rounds";
import LiveVote from "@/components/ui/LiveVote";
import { WireBox } from "@/components/ui-test/WireBox";
import { DataReadout } from "@/components/ui-test/DataReadout";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Campus time, not server time: a 00:30 post in Lagos is still "today".
function todayInLagos(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
}

// event_date comes back from Postgres as a Date, not a string — never
// String() it, or you get "Fri Nov 2" and every event lands in the wrong bucket.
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
  const ampm = h < 12 ? "am" : "pm";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m}${ampm}`;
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
    <WireBox className="p-0">
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="font-display break-words text-[17px] leading-tight text-plasma">
            {e.venue}
          </p>
          <p className="mt-0.5 truncate font-mono text-[11px] tracking-[0.02em] text-plasma/55">
            {e.title}
          </p>
        </div>
        {done ? (
          <span className="shrink-0 border border-ion-primary/60 bg-ion-primary/10 px-2 py-1 font-mono text-[10px] text-ion-primary shadow-[0_0_8px_rgba(0,240,255,0.2)]">
            ✓ Confirmed
          </span>
        ) : (
          <span className="shrink-0 border border-ion-secondary/60 bg-ion-secondary/10 px-2 py-1 font-mono text-[10px] text-ion-secondary">
            Pending
          </span>
        )}
      </div>
      <div className="border-t border-wire px-4 py-2">
        <p className="font-mono text-[10px] tracking-[0.04em] text-plasma/40">
          {when}
        </p>
      </div>
    </WireBox>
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
    <div className="mx-auto max-w-[640px] px-4 pb-24 pt-6">
      <p className="kicker text-ion-primary">Campus Live</p>
      <h1 className="mt-1 font-display text-4xl leading-none tracking-tight text-plasma">
        What Moved.
      </h1>
      <p className="mt-3 max-w-[46ch] font-mono text-[11px] leading-relaxed tracking-[0.02em] text-plasma/50">
        Say yes if you saw it too — real weight reaches quorum, then a block can seal it.
      </p>

      {/* 1. THE VOTE — the one thing that needs the reader right now */}
      {voteEvent && tally ? (
        <LiveVote event={voteEvent as any} tally={tally} roundNumber={round?.round ?? null} />
      ) : (
        <WireBox label="System Status" tag="Idle" glow="secondary" className="mt-6">
          <p className="font-display text-xl leading-tight text-plasma">
            {nothingAtAll ? "Nobody has posted yet." : "Nothing is waiting."}
          </p>
          <p className="mt-2 font-mono text-[11px] leading-relaxed tracking-[0.02em] text-plasma/50">
            {nothingAtAll
              ? "Be the first. Post the change you just heard about — the venue, the time, and what you were told."
              : "Every change on the board has been confirmed or dropped. Post the next one."}
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link href="/app/board" className="ion-btn">
              Post a venue change →
            </Link>
            <Link href="/app/schedule" className="ion-btn ion-btn--secondary">
              See the timetable
            </Link>
          </div>
        </WireBox>
      )}

      {/* 2. TODAY — what is on, now */}
      {now.length > 0 && (
        <section className="mt-10">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg tracking-tight text-plasma">Happening Today</h2>
            <span className="border border-wire bg-void-lattice px-2 py-1 font-mono text-[10px] font-bold text-ion-primary">
              {now.length}
            </span>
          </div>
          <div className="mt-4 space-y-3">
            {now.map((e) => (
              <EventRow key={e.id} e={e} showWhen="now" />
            ))}
          </div>
        </section>
      )}

      {/* 3. NEXT — what is coming */}
      {next.length > 0 && (
        <section className="mt-9">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg tracking-tight text-plasma">Next Up</h2>
            <Link href="/app/schedule" className="font-mono text-[10px] tracking-[0.04em] text-ion-primary hover:underline">
              Timetable
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {next.map((e) => (
              <EventRow key={e.id} e={e} showWhen="next" />
            ))}
          </div>
        </section>
      )}

      {/* 4. PROOF — what the cohort already confirmed, with how long ago */}
      {confirmed.length > 0 && (
        <section className="mt-9">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg tracking-tight text-plasma">Just Confirmed</h2>
            <Link href="/app/rounds" className="font-mono text-[10px] tracking-[0.04em] text-ion-primary hover:underline">
              The Chain
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {confirmed.map((e) => (
              <EventRow key={e.id} e={e} showWhen="past" />
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 grid gap-3 sm:grid-cols-2">
        <Link href="/app/board" className="group block">
          <WireBox label="Module" tag="Board">
            <p className="kicker text-plasma/50">The Board</p>
            <p className="mt-1 font-display text-base text-plasma">Post · Mempool</p>
          </WireBox>
        </Link>
        <Link href="/app/rounds" className="group block">
          <WireBox label="Module" tag="Chain">
            <p className="kicker text-plasma/50">The Chain</p>
            <p className="mt-1 font-display text-base text-plasma">
              {round ? `Block #${round.round} Open` : "See the Blocks"}
            </p>
          </WireBox>
        </Link>
      </div>

      <p className="mt-8 font-mono text-[10px] tracking-[0.04em] text-plasma/40">
        Advisory · Not official university communication
      </p>
    </div>
  );
}
