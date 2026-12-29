import Link from "next/link";
import Countdown from "@/components/ui/Countdown";
import { currentRound, leaderboard, barCap } from "@/lib/domains/rounds";
import { listEvents } from "@/lib/domains/events";
import { stats } from "@/lib/domains/misc";
import { getTally } from "@/lib/domains/votes";
import LiveRadar from "@/components/road/LiveRadar";
import { WireBox } from "@/components/ui-test/WireBox";
import { DataReadout } from "@/components/ui-test/DataReadout";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Round = Awaited<ReturnType<typeof currentRound>>;

async function loadLive() {
  const [round, stat, events, leaders] = await Promise.allSettled([
    currentRound(),
    stats(),
    listEvents({ limit: 60 }),
    leaderboard(5),
  ]);
  const evList = events.status === "fulfilled" ? (events.value as any[]) : [];
  const pending = evList.filter((e) => String(e.status).toLowerCase() === "pending");
  const signals = await Promise.all(
    pending.slice(0, 12).map(async (e) => {
      let yes = 0;
      let no = 0;
      let required = Number(e.required_points) || 0;
      try {
        const t = await getTally(String(e.id));
        yes = Number(t.yes) || 0;
        no = Number(t.no) || 0;
        required = Number(t.required) || required;
      } catch {
        yes = 0;
        no = 0;
        required = Number(e.required_points) || 0;
      }
      return {
        id: String(e.id),
        title: String(e.title),
        venue: String(e.venue),
        event_date: String(e.event_date),
        event_time: String(e.event_time),
        status: String(e.status),
        severity: String(e.severity || ""),
        scope_type: String(e.scope_type),
        scope_value: e.scope_value ?? null,
        yes,
        no,
        required,
        created_at: String(e.created_at || ""),
      };
    })
  );
  return {
    round: round.status === "fulfilled" ? (round.value as Round) : null,
    stat: stat.status === "fulfilled" ? stat.value : null,
    events: evList,
    leaders: leaders.status === "fulfilled" ? (leaders.value as any[]) : [],
    signals,
  };
}

const steps = [
  {
    n: "01",
    t: "Post the move",
    d: "A hall changes, a lecturer shifts the time, a rep hears it first. Drop it once — it enters the mempool.",
    accent: "primary",
  },
  {
    n: "02",
    t: "Students verify",
    d: "People who were there confirm or reject. Trust is earned per update, not handed out in a group chat.",
    accent: "plasma",
  },
  {
    n: "03",
    t: "The chain locks it",
    d: "The lowest ticket wins the round, the winning grid becomes the next timetable version, the block is chained.",
    accent: "secondary",
  },
];

const features = [
  ["Live Road", "Tap a hall, see the notices, check your level. The campus map is the feed."],
  ["The Grid", "A 6×6 Latin square — no hall double-booked, no score of zero. The timetable is the proof."],
  ["The Ticket", "Lowest Argon2id ticket wins, not the best-looking score. Luck is verifiable."],
  ["The Chain", "Every winner carries prev_hash and tx_root. Empty rounds still chain. Nothing quietly disappears."],
];

export default async function LandingPage() {
  const { round, stat, events, leaders, signals } = await loadLive();
  const verified = Number(stat?.events_by_status?.verified ?? 0);
  const totalEvents = Number(stat?.events ?? events.length ?? 0);
  const users = Number(stat?.users ?? 0);
  const mined = Number(stat?.mined ?? 0);
  const bar = round ? barCap(round.lattice_order) : 0;
  const barPct = round && bar ? Math.min(100, Math.max(8, Math.round((1 - round.difficulty / bar) * 100))) : 0;

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Ambient ion geometry */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-[-18rem] h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(0,240,255,0.10),transparent_62%)]" />
        <div className="absolute right-[-10rem] top-[28rem] h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(112,0,255,0.10),transparent_60%)]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ion-primary/50 to-transparent" />
      </div>

      <div className="relative">
        {/* top bar */}
        <header className="border-b border-wire/80 bg-void/70 backdrop-blur">
          <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-3" aria-label="PHYSI home">
              <span className="grid h-9 w-9 place-items-center border border-ion-primary/60 font-display text-base text-ion-primary shadow-[0_0_18px_rgba(0,240,255,0.18)_inset]">
                P
              </span>
              <span className="font-display text-lg tracking-tight text-plasma">PHYSI</span>
              <span className="hidden border-l border-wire pl-3 font-mono text-[10px] tracking-[0.08em] text-plasma/40 sm:inline">
                campus signal layer
              </span>
            </Link>
            <nav className="hidden items-center gap-6 font-mono text-[11px] text-plasma/55 md:flex">
              <Link href="/app" className="transition-colors hover:text-ion-primary">Feed</Link>
              <Link href="/app/schedule" className="transition-colors hover:text-ion-primary">Schedule</Link>
              <Link href="/app/mining" className="transition-colors hover:text-ion-primary">Mine</Link>
              <Link href="/app/rounds" className="transition-colors hover:text-ion-primary">Chain</Link>
              <Link href="/app/roadmap" className="transition-colors hover:text-ion-primary">Road</Link>
            </nav>
            <Link href="/app" className="ion-btn min-h-[40px] px-4 text-[10px]">
              See what moved →
            </Link>
          </div>
        </header>

        {/* telemetry ticker */}
        <div className="border-b border-wire/60 bg-void-lattice/50" aria-hidden="true">
          <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 font-mono text-[10px] tracking-[0.06em] text-plasma/35 sm:px-6">
            <span className="inline-flex items-center gap-1.5 text-ion-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-ion-primary animate-pulse" />
              round {round ? `#${round.round}` : "syncing"}
            </span>
            <span>{round ? `${round.lattice_order}×${round.lattice_order} grid` : "grid loading"}</span>
            <span>bar {round ? round.difficulty : "—"}</span>
            <span>{verified} verified slips</span>
            <span className="hidden sm:inline">lowest ticket wins</span>
            <span className="ml-auto hidden text-plasma/25 md:inline">advisory — not official university communication</span>
          </div>
        </div>

        <main className="mx-auto max-w-[1180px] px-4 sm:px-6">
          {/* hero */}
          <section className="grid gap-12 py-14 lg:grid-cols-[1.08fr_.92fr] lg:items-center lg:py-20">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 border border-ion-primary/40 bg-ion-primary/5 px-2.5 py-1 font-mono text-[10px] text-ion-primary">
                  <span className="h-1.5 w-1.5 rounded-full bg-ion-primary animate-pulse" /> live feed
                </span>
                <span className="border border-wire px-2.5 py-1 font-mono text-[10px] text-plasma/55">{users} wallets</span>
                <span className="border border-wire px-2.5 py-1 font-mono text-[10px] text-plasma/55">{totalEvents} slips</span>
                <span className="border border-ion-secondary/40 bg-ion-secondary/5 px-2.5 py-1 font-mono text-[10px] text-ion-secondary">advisory</span>
              </div>

              <h1 className="mt-7 font-display text-[15vw] leading-[0.86] tracking-[-0.045em] text-plasma sm:text-[84px] lg:text-[90px]">
                Know the
                <br />
                move
                <br />
                <span className="relative inline-block text-ion-primary">
                  before
                  <span aria-hidden className="absolute -bottom-1 left-0 h-px w-full bg-gradient-to-r from-ion-primary via-ion-primary/40 to-transparent shadow-[0_0_10px_rgba(0,240,255,0.6)]" />
                </span>
                <br />
                you move<span className="text-ion-secondary">.</span>
              </h1>

              <p className="mt-7 max-w-[540px] text-[15px] leading-relaxed text-plasma/60 sm:text-base">
                PHYSI turns the small campus updates that die in group chats into a visible, verifiable feed. Post it,
                let coursemates confirm it, and watch the timetable chain lock the truth in place.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/app" className="ion-btn min-h-[48px]">
                  See what moved →
                </Link>
                <Link href="/live" className="ion-btn ion-btn--secondary min-h-[48px]">
                  Watch the chain live
                </Link>
                <Link href="/join" className="min-h-[48px] px-2 font-mono text-[11px] text-plasma/55 underline decoration-wire underline-offset-4 transition-colors hover:text-ion-primary">
                  Create a handle
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-2 gap-px bg-wire sm:grid-cols-4">
                <div className="bg-void-lattice/80 px-4 py-3.5">
                  <DataReadout label="Wallets" value={users} tone="primary" />
                </div>
                <div className="bg-void-lattice/80 px-4 py-3.5">
                  <DataReadout label="Slips" value={totalEvents} tone="plasma" />
                </div>
                <div className="bg-void-lattice/80 px-4 py-3.5">
                  <DataReadout label="Verified" value={verified} tone="plasma" />
                </div>
                <div className="bg-void-lattice/80 px-4 py-3.5">
                  <DataReadout label="Proofs" value={mined} tone="secondary" />
                </div>
              </div>
            </div>

            {/* live console */}
            <div className="relative">
              <div aria-hidden className="absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(0,240,255,0.10),transparent_65%)]" />
              <WireBox label={`Live · Round ${round ? `#${round.round}` : "—"}`} tag="PhysiChain" glow="primary" className="relative p-0">
                <div className="p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[10px] tracking-[0.08em] text-ion-primary">Current round</p>
                      <p className="mt-1 font-display text-5xl leading-none tabular-nums text-plasma sm:text-6xl">
                        {round ? `#${round.round}` : "—"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[10px] tracking-[0.08em] text-plasma/40">Closes in</p>
                      <p className="mt-1 font-display text-3xl tabular-nums text-ion-primary">
                        {round ? <Countdown seconds={round.ends_in_secs} /> : "—:—"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-wire pt-4">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="text-plasma/45">Entry bar</span>
                      <span className="tabular-nums text-ion-primary">{round ? `${round.difficulty} / ${bar}` : "—"}</span>
                    </div>
                    <div className="mt-2 h-1 overflow-hidden bg-wire">
                      <div
                        className="h-full bg-ion-primary shadow-[0_0_10px_rgba(0,240,255,0.6)] transition-all duration-700"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                    <p className="mt-2 font-mono text-[10px] leading-relaxed text-plasma/35">
                      Lower ticket wins at close. Every entry is recomputed server-side — claimed scores are never trusted.
                    </p>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-px bg-wire">
                    <div className="bg-void-lattice/80 px-3 py-2.5">
                      <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/40">Leader</p>
                      <p className="mt-1 truncate font-mono text-xs font-bold text-plasma">
                        {round?.leader ? `0x${String(round.leader.ticket).slice(0, 10)}…` : "be first"}
                      </p>
                    </div>
                    <div className="bg-void-lattice/80 px-3 py-2.5">
                      <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/40">Reward</p>
                      <p className="mt-1 font-mono text-xs font-bold text-ion-primary">+{round?.reward ?? 1} $PHY</p>
                    </div>
                    <div className="col-span-2 bg-void-lattice/80 px-3 py-2.5">
                      <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/40">Prev block</p>
                      <p className="mt-1 truncate font-mono text-xs font-bold text-plasma/80">
                        {round?.prev_hash ? String(round.prev_hash).slice(0, 26) : "GENESIS"}
                      </p>
                    </div>
                  </div>

                  <Link href="/app/mining" className="ion-btn ion-btn--secondary mt-5 min-h-[50px] w-full">
                    Mine this round →
                  </Link>
                </div>
              </WireBox>
              <p className="mt-3 text-center font-mono text-[10px] tracking-[0.06em] text-plasma/35">
                confidence is a live property, not a badge
              </p>
            </div>
          </section>

          {/* live radar */}
          <LiveRadar
            signals={signals}
            round={round}
            onSelect={() => {
              (window as any).location = `/app#vote`;
            }}
          />

          {/* protocol */}
          <section className="border-t border-wire py-14">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="kicker text-ion-primary">The protocol</p>
                <h2 className="mt-2 font-display text-3xl tracking-tight text-plasma sm:text-4xl">
                  From rumour <span className="text-plasma/35">to signal.</span>
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-plasma/50">
                No pretending the feed is official. No hiding uncertainty. The strength of every update is legible.
              </p>
            </div>
            <div className="mt-8 grid gap-px bg-wire md:grid-cols-3">
              {steps.map((s) => (
                <article key={s.n} className="group relative bg-void-lattice/80 p-6">
                  <span className="font-mono text-[11px] text-plasma/30">/{s.n}</span>
                  <h3 className="mt-10 font-display text-xl tracking-tight text-plasma">{s.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-plasma/55">{s.d}</p>
                  <span
                    aria-hidden
                    className={`absolute bottom-0 left-0 h-px w-0 transition-all duration-500 group-hover:w-full ${
                      s.accent === "primary"
                        ? "bg-ion-primary"
                        : s.accent === "secondary"
                          ? "bg-ion-secondary"
                          : "bg-plasma/40"
                    }`}
                  />
                </article>
              ))}
            </div>
          </section>

          {/* features */}
          <section className="border-t border-wire py-14">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="kicker text-ion-primary">Under the hood</p>
                <h2 className="mt-2 font-display text-3xl tracking-tight text-plasma sm:text-4xl">
                  Four things that actually hold.
                </h2>
              </div>
            </div>
            <div className="mt-8 grid gap-px bg-wire sm:grid-cols-2 lg:grid-cols-4">
              {features.map(([t, d], i) => (
                <article key={t} className="group bg-void-lattice/80 p-5 transition-colors hover:bg-void-lattice">
                  <p className="font-mono text-[10px] text-plasma/30">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="mt-4 font-display text-lg tracking-tight text-plasma">{t}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-plasma/55">{d}</p>
                </article>
              ))}
            </div>
          </section>

          {/* leaderboard + doors */}
          <section className="grid gap-4 border-t border-wire py-14 lg:grid-cols-[1.1fr_.9fr]">
            <WireBox label="Top miners" tag="The board" className="p-0">
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] tracking-[0.06em] text-plasma/40">Top miners</p>
                  <Link href="/app/rounds" className="font-mono text-[11px] text-ion-primary underline underline-offset-2">
                    full chain →
                  </Link>
                </div>
                <div className="mt-4 divide-y divide-wire border-y border-wire">
                  {leaders.length === 0 ? (
                    <p className="py-6 text-center font-mono text-xs text-plasma/40">
                      No winners yet. Your tap could be the first block.
                    </p>
                  ) : (
                    leaders.map((l, i) => (
                      <div key={`${l.nickname}-${i}`} className="flex items-center justify-between gap-3 py-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`grid h-7 w-7 place-items-center border font-mono text-[11px] tabular-nums ${
                              i === 0
                                ? "border-ion-primary/60 bg-ion-primary/10 text-ion-primary"
                                : i === 2
                                  ? "border-ion-secondary/50 bg-ion-secondary/10 text-ion-secondary"
                                  : "border-wire text-plasma/50"
                            }`}
                          >
                            {i + 1}
                          </span>
                          <span className="font-mono text-sm text-plasma">@{l.nickname}</span>
                        </div>
                        <span className="font-mono text-[11px] text-plasma/40">best {l.best_score}</span>
                        <span className="font-mono text-xs tabular-nums text-plasma/80">
                          {l.wins}W <span className="text-ion-primary">+{Number(l.earned).toFixed(2)}</span>
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </WireBox>

            <div className="grid gap-px bg-wire">
              <Link href="/app/roadmap" className="group flex items-center justify-between bg-void-lattice/80 p-5 transition-colors hover:bg-void-lattice">
                <div>
                  <p className="font-mono text-[10px] text-ion-primary">Door one</p>
                  <h3 className="mt-1 font-display text-2xl tracking-tight text-plasma">The Road</h3>
                  <p className="mt-1 text-sm text-plasma/50">Campus map, hall notices, verify what you see.</p>
                </div>
                <span className="font-display text-3xl text-ion-primary/70 transition-transform group-hover:translate-x-1">→</span>
              </Link>
              <Link href="/app/mining" className="group flex items-center justify-between bg-void-lattice/80 p-5 transition-colors hover:bg-void-lattice">
                <div>
                  <p className="font-mono text-[10px] text-ion-primary">Door two</p>
                  <h3 className="mt-1 font-display text-2xl tracking-tight text-plasma">The Mine</h3>
                  <p className="mt-1 text-sm text-plasma/50">Grind a ticket, win the round, lock the block.</p>
                </div>
                <span className="font-display text-3xl text-ion-primary/70 transition-transform group-hover:translate-x-1">→</span>
              </Link>
              <Link href="/app/schedule" className="group flex items-center justify-between bg-void-lattice/80 p-5 transition-colors hover:bg-void-lattice">
                <div>
                  <p className="font-mono text-[10px] text-plasma/40">The artifact</p>
                  <h3 className="mt-1 font-display text-2xl tracking-tight text-plasma">The Timetable</h3>
                  <p className="mt-1 text-sm text-plasma/50">Each winning grid becomes the next version.</p>
                </div>
                <span className="font-display text-3xl text-plasma/40 transition-transform group-hover:translate-x-1">→</span>
              </Link>
              <Link href="/app/rounds" className="group flex items-center justify-between bg-void-lattice/80 p-5 transition-colors hover:bg-void-lattice">
                <div>
                  <p className="font-mono text-[10px] text-plasma/40">The ledger</p>
                  <h3 className="mt-1 font-display text-2xl tracking-tight text-plasma">The Chain</h3>
                  <p className="mt-1 text-sm text-plasma/50">Blocks sealed by coursemates, checkable by everyone.</p>
                </div>
                <span className="font-display text-3xl text-plasma/40 transition-transform group-hover:translate-x-1">→</span>
              </Link>
            </div>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-wire py-8 font-mono text-[10px] tracking-[0.06em] text-plasma/35">
            <span>PHYSI / campus signal layer</span>
            <span>
              $PHY has no cash value · advisory, not official ·{" "}
              <Link href="/terms" className="underline underline-offset-2 hover:text-plasma/60">
                terms
              </Link>
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
