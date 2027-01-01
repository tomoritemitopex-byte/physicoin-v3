import Link from "next/link";
import Countdown from "@/components/ui/Countdown";
import { currentRound, leaderboard, barCap } from "@/lib/domains/rounds";
import { listEvents } from "@/lib/domains/events";
import { stats } from "@/lib/domains/misc";
import { getTally } from "@/lib/domains/votes";
import LiveRadar from "@/components/road/LiveRadar";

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
  { n: "01", t: "Post the move", d: "Drop the venue change once." },
  { n: "02", t: "Students verify", d: "Real weight reaches quorum." },
  { n: "03", t: "The chain seals it", d: "Lowest ticket wins. The block is sealed." },
];

const features = [
  ["THE ROAD", "Tap a hall to open its notices."],
  ["THE GRID", "No hall double-booked. No score of zero."],
  ["THE TICKET", "Lowest ticket wins. Luck is verifiable."],
  ["THE CHAIN", "Every block carries prev_hash and tx_root."],
];

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="tally-card-flat num-object px-3 py-3">
      <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="mt-1 font-display text-[28px] font-bold leading-none text-ink">{value}</p>
    </div>
  );
}

export default async function LandingPage() {
  const { round, stat, events, leaders, signals } = await loadLive();
  const verified = Number(stat?.events_by_status?.verified ?? 0);
  const totalEvents = Number(stat?.events ?? events.length ?? 0);
  const users = Number(stat?.users ?? 0);
  const mined = Number(stat?.mined ?? 0);
  const bar = round ? barCap(round.lattice_order) : 0;
  const barPct = round && bar ? Math.min(100, Math.max(8, Math.round((1 - round.difficulty / bar) * 100))) : 0;

  return (
    <div className="tally-stage min-h-screen text-ink">
      <header className="border-b border-white/10 bg-[#14110e]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5" aria-label="PHYSI home">
            <span aria-hidden="true" className="h-[18px] w-[18px] rounded-[2px] bg-primary" />
            <span className="font-display text-[20px] font-bold leading-none tracking-[0.04em] text-ink">PHYSI</span>
            <span className="hidden border-l border-white/15 pl-3 font-mono text-[10px] tracking-[0.1em] text-paper2/60 sm:inline">
              THE TALLY HOUSE
            </span>
          </Link>
          <nav className="hidden items-center gap-6 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] lg:flex" aria-label="Four doors">
            <Link href="/app/roadmap" className="text-paper2/65 hover:text-ink">ROAD</Link>
            <Link href="/app" className="text-paper2/65 hover:text-ink">FEED</Link>
            <Link href="/app/mining" className="text-paper2/65 hover:text-ink">MINE</Link>
            <Link href="/app/profile" className="text-paper2/65 hover:text-ink">PROFILE</Link>
          </nav>
          <Link href="/app" className="tally-btn min-h-[40px] px-3 text-[10px]">
            ENTER FEED →
          </Link>
        </div>
      </header>

      <div className="brutal-marquee" aria-hidden="true">
        <div className="brutal-marquee__track">
          {[0, 1].map((k) => (
            <span key={k} className="inline-flex items-center gap-8">
              <span>● ROUND {round ? `#${round.round}` : "SYNCING"}</span>
              <span>● {round ? `${round.lattice_order}×${round.lattice_order} GRID` : "GRID LOADING"}</span>
              <span>● BAR {round ? round.difficulty : "—"}</span>
              <span>● {verified} VERIFIED SLIPS</span>
              <span>● LOWEST TICKET WINS</span>
              <span>● ADVISORY — NOT OFFICIAL UNIVERSITY COMMUNICATION</span>
            </span>
          ))}
        </div>
      </div>

      <main className="tally-scene mx-auto max-w-[1180px] px-4 sm:px-6">
        <section className="grid gap-10 py-10 lg:grid-cols-[1.08fr_.92fr] lg:items-center lg:py-14">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="tally-tag tally-tag-oxide">● LIVE FEED</span>
              <span className="tally-tag">{users} WALLETS</span>
              <span className="tally-tag">{totalEvents} SLIPS</span>
              <span className="tally-tag tally-tag-cobalt">ADVISORY</span>
            </div>

            <h1 className="mt-5 font-display text-[52px] font-bold leading-[0.86] tracking-[-0.04em] text-ink sm:text-[78px] lg:text-[88px]">
              WHAT MOVED.
              <br />
              SEALED
              <br />
              BY VOTE.
            </h1>

            <p className="mt-5 max-w-[540px] text-[16px] leading-7 text-paper2/78">
              A public notice for what moved. Votes have weight. Blocks get sealed.{" "}
              <span className="font-semibold text-ink">The coin is kept, not spent.</span>
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="/app" className="tally-btn">
                SEE WHAT MOVED →
              </Link>
              <Link href="/join" className="tally-btn tally-btn-secondary">
                CREATE A HANDLE
              </Link>
              <Link href="/live" className="tally-link font-mono text-[10px] uppercase tracking-[0.08em]">
                WATCH THE CHAIN LIVE
              </Link>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Wallets" value={users} />
              <Stat label="Slips" value={totalEvents} />
              <Stat label="Verified" value={verified} />
              <Stat label="Proofs" value={mined} />
            </div>
          </div>

          <div className="relative">
            <div className="tally-float depth-seal relative mx-auto flex h-[300px] w-full max-w-[440px] items-center justify-center sm:h-[410px]">
              <div className="absolute right-2 top-2 h-[200px] w-[200px] rounded-full border border-white/10 bg-[#0b1730] sm:right-6 sm:h-[260px] sm:w-[260px]" aria-hidden="true" />
              <div className="tally-seal tally-seal-big absolute right-0 top-0 h-[200px] w-[200px] !shadow-[0_0_46px_rgba(255,180,84,0.45)] sm:right-3 sm:top-3 sm:h-[260px] sm:w-[260px]" aria-hidden="true">
                <div className="text-center">
                  <p className="font-display text-[42px] font-extrabold leading-[0.86] sm:text-[56px]">TRUE</p>
                  <p className="mt-1 font-mono text-[9px] tracking-[0.3em] sm:text-[11px]">BY VOTE</p>
                </div>
              </div>
              <div
                className="tally-float depth-ticket tally-ticket absolute bottom-8 left-0 rounded-[2px] border-2 border-ink bg-accent px-5 py-4 sm:bottom-10 sm:left-3"
                aria-hidden="true"
              >
                <p className="font-mono text-[9px] font-semibold tracking-[0.2em] text-white">ADMIT ONE</p>
                <p className="mt-1 font-mono text-[9px] tracking-[0.06em] text-white">CAMPUS TRUTH</p>
              </div>
              <div className="absolute bottom-0 right-4 hidden rounded-[12px] border border-white/15 bg-[#0b1730]/90 px-3 py-2 shadow-[0_14px_26px_rgba(0,0,0,.45)] sm:block">
                <p className="font-mono text-[8px] tracking-[0.1em] text-muted">ONE EVENT · ONE BLOCK</p>
              </div>
            </div>

            <div className="tally-card tally-rise mt-5 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-primary">CURRENT ROUND</p>
                  <p className="mt-1 font-display text-[44px] font-bold leading-none text-ink">
                    {round ? `#${round.round}` : "—"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">CLOSES IN</p>
                  <p className="mt-1 font-display text-[30px] font-bold leading-none text-ink">
                    {round ? <Countdown seconds={round.ends_in_secs} /> : "—:—"}
                  </p>
                </div>
              </div>

              <div className="mt-4 border-t border-border pt-3">
                <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.1em]">
                  <span className="text-muted">ENTRY BAR</span>
                  <span className="font-semibold text-ink">{round ? `${round.difficulty} / ${bar}` : "—"}</span>
                </div>
                <div className="mt-2 h-2.5 border border-ink bg-paper2 p-[1px]">
                  <div className="h-full bg-accent" style={{ width: `${barPct}%` }} />
                </div>
                <p className="mt-2 font-mono text-[9px] leading-relaxed text-muted">
                  Lower ticket wins at close. Every entry is recomputed server-side — claimed scores are never trusted.
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="border border-border bg-paper px-3 py-2">
                  <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">LEADER</p>
                  <p className="mt-1 truncate font-mono text-[11px] font-semibold text-ink">
                    {round?.leader ? `0x${String(round.leader.ticket).slice(0, 10)}…` : "be first"}
                  </p>
                </div>
                <div className="border border-border bg-paper px-3 py-2">
                  <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">REWARD</p>
                  <p className="mt-1 font-mono text-[11px] font-semibold text-ink">+{round?.reward ?? 1} $PHY</p>
                </div>
                <div className="col-span-2 border border-border bg-paper px-3 py-2">
                  <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">PREV BLOCK</p>
                  <p className="mt-1 truncate font-mono text-[11px] font-semibold text-ink">
                    {round?.prev_hash ? String(round.prev_hash).slice(0, 26) : "GENESIS"}
                  </p>
                </div>
              </div>

              <Link href="/app/mining" className="tally-btn mt-4 w-full">
                MINE THIS ROUND →
              </Link>
            </div>
          </div>
        </section>

        <div className="tally-float depth-card">
          <LiveRadar signals={signals} round={round} />
        </div>

        <section className="border-t border-white/10 py-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="kicker stage-kicker">THE PROTOCOL</p>
              <h2 className="mt-2 font-display text-[32px] font-bold leading-none text-ink sm:text-[40px]">FROM RUMOUR TO SIGNAL.</h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-paper2/75">Every update shows its real weight.</p>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {steps.map((s) => (
              <article key={s.n} className="tally-card tally-rise p-5">
                <span className="font-mono text-[10px] font-semibold text-primary">/{s.n}</span>
                <h3 className="mt-8 font-display text-[24px] font-bold leading-none">{s.t}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{s.d}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-t border-white/10 py-10">
          <div>
            <p className="kicker stage-kicker">UNDER THE HOOD</p>
            <h2 className="mt-2 font-display text-[32px] font-bold leading-none text-ink sm:text-[40px]">FOUR THINGS THAT ACTUALLY HOLD.</h2>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(([t, d], i) => (
              <article key={t} className="tally-card-flat tally-rise p-4">
                <p className="font-mono text-[9px] tracking-[0.1em] text-primary">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-3 font-display text-[20px] font-bold leading-none">{t}</h3>
                <p className="mt-2 text-[13px] leading-6 text-muted">{d}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-4 border-t border-white/10 py-10 lg:grid-cols-[1.1fr_.9fr]">
          <div className="tally-card p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="kicker">TOP MINERS</p>
                <h2 className="mt-1 font-display text-[28px] font-bold leading-none">THE BOARD</h2>
              </div>
            </div>
            <div className="mt-4">
              {leaders.length === 0 ? (
                <p className="py-6 text-center font-mono text-[10px] text-muted">No winners yet.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {leaders.map((l, i) => (
                    <div key={`${l.nickname}-${i}`} className="num-object flex items-center gap-3 p-3">
                      <span className="font-display text-[34px] font-extrabold leading-none text-sage-ink">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-sm font-semibold">@{l.nickname}</span>
                        <span className="block font-mono text-[9px] text-muted">best {l.best_score} · {l.wins}W</span>
                      </span>
                      <span className="font-display text-[20px] font-bold text-gold">+{Number(l.earned).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-3">
            <Link href="/app/roadmap" className="tally-card flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">DOOR ONE</p>
                <h3 className="mt-1 font-display text-[24px] font-bold leading-none">THE ROAD</h3>
                <p className="mt-1 text-sm text-muted">Campus map, hall notices, verify what you see.</p>
              </div>
              <span className="font-display text-3xl">→</span>
            </Link>
            <Link href="/app" className="tally-card flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">DOOR TWO</p>
                <h3 className="mt-1 font-display text-[24px] font-bold leading-none">THE FEED</h3>
                <p className="mt-1 text-sm text-muted">Vote yes or no; weighted quorum confirms the move.</p>
              </div>
              <span className="font-display text-3xl">→</span>
            </Link>
            <Link href="/app/mining" className="tally-card-ink flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-paper2">DOOR THREE</p>
                <h3 className="mt-1 font-display text-[24px] font-bold leading-none text-ink">THE MINE</h3>
                <p className="mt-1 text-sm text-paper2">Grind a ticket, win the round, seal a block.</p>
              </div>
              <span className="font-display text-3xl text-ink">→</span>
            </Link>
            <Link href="/app/profile" className="tally-card flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">DOOR FOUR</p>
                <h3 className="mt-1 font-display text-[24px] font-bold leading-none">PROFILE</h3>
                <p className="mt-1 text-sm text-muted">Your handle, the $PHY wallet and the kept coin.</p>
              </div>
              <span className="font-display text-3xl">→</span>
            </Link>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-7 font-mono text-[10px] tracking-[0.06em] text-paper2/60">
          <span>PHYSI / THE TALLY HOUSE</span>
          <span>
            $PHY has no cash value · advisory, not official ·{" "}
            <Link href="/terms" className="underline">
              terms
            </Link>
          </span>
        </footer>
      </main>
    </div>
  );
}
