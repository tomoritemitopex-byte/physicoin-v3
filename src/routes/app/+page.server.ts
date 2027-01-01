import type { PageServerLoad } from "./$types";
import { listEvents } from "$lib/server/domains/events";
import { getTally } from "$lib/server/domains/votes";
import { currentRound } from "$lib/server/domains/rounds";

function iso(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  return String(v ?? "");
}

export const load: PageServerLoad = async () => {
  let all: any[] = [];
  let voteEvent: any = null;
  let tally: any = null;
  let round: any = null;

  try {
    all = ((await listEvents({ limit: 60 })) as any[]) ?? [];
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

  const events = all.map((e) => ({
    id: String(e.id),
    title: String(e.title),
    venue: String(e.venue),
    event_date: iso(e.event_date),
    event_time: String(e.event_time || ""),
    status: String(e.status || ""),
    created_at: iso(e.created_at),
    severity: e.severity ?? null,
    required_points: e.required_points ?? 0,
    block_round: e.block_round ?? null,
    scope_value: e.scope_value ?? null,
    scope_type: e.scope_type ?? null,
  }));

  return {
    events,
    voteEvent: voteEvent
      ? {
          id: String(voteEvent.id),
          title: String(voteEvent.title),
          venue: String(voteEvent.venue),
          event_date: iso(voteEvent.event_date),
          event_time: String(voteEvent.event_time || ""),
          severity: voteEvent.severity ?? null,
          required_points: voteEvent.required_points ?? 0,
        }
      : null,
    tally: tally
      ? {
          yes: Number(tally.yes) || 0,
          no: Number(tally.no) || 0,
          required: Number(tally.required) || 0,
          status: String(tally.status || "pending"),
        }
      : null,
    round: round
      ? { round: Number((round as any).round) || 0, ends_in_secs: Number((round as any).ends_in_secs) || 0 }
      : null,
  };
};
