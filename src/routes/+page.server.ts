import type { PageServerLoad } from "./$types";
import { currentRound, leaderboard, barCap } from "$lib/server/domains/rounds";
import { listEvents } from "$lib/server/domains/events";
import { stats } from "$lib/server/domains/misc";
import { getTally } from "$lib/server/domains/votes";

type Round = Awaited<ReturnType<typeof currentRound>>;

async function loadLive() {
  const [round, stat, events, leaders] = await Promise.allSettled([
    currentRound(),
    stats(),
    listEvents({ limit: 60 }),
    leaderboard(5),
  ]);
  const evList = events.status === "fulfilled" ? ((events.value as any[]) ?? []) : [];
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
    stat: stat.status === "fulfilled" ? (stat.value as any) : null,
    events: evList,
    leaders: leaders.status === "fulfilled" ? ((leaders.value as any[]) ?? []) : [],
    signals,
  };
}

export const load: PageServerLoad = async () => {
  const { round, stat, events, leaders, signals } = await loadLive();
  const verified = Number(stat?.events_by_status?.verified ?? 0);
  const totalEvents = Number(stat?.events ?? events.length ?? 0);
  const users = Number(stat?.users ?? 0);
  const mined = Number(stat?.mined ?? 0);
  const bar = round ? barCap(round.lattice_order) : 0;
  const barPct = round && bar ? Math.min(100, Math.max(8, Math.round((1 - round.difficulty / bar) * 100))) : 0;

  return {
    round: round
      ? {
          round: Number((round as any).round) || 0,
          lattice_order: Number((round as any).lattice_order) || 0,
          difficulty: Number((round as any).difficulty) || 0,
          ends_in_secs: Number((round as any).ends_in_secs) || 0,
          reward: Number((round as any).reward) || 1,
          prev_hash: String((round as any).prev_hash || "GENESIS"),
          leader: (round as any).leader
            ? {
                score: Number((round as any).leader.score) || 0,
                ticket: String((round as any).leader.ticket || ""),
              }
            : null,
        }
      : null,
    verified,
    totalEvents,
    users,
    mined,
    bar,
    barPct,
    leaders: leaders.map((l: any) => ({
      nickname: String(l.nickname || ""),
      best_score: Number(l.best_score) || 0,
      wins: Number(l.wins) || 0,
      earned: String(l.earned ?? "0"),
    })),
    signals,
  };
};
