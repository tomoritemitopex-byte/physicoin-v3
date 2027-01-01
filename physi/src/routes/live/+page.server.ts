import type { PageServerLoad } from "./$types";
import { recentRounds, recentWins, chainTotals, verifyChain } from "$lib/server/domains/rounds";
import { stats } from "$lib/server/domains/misc";

export const load: PageServerLoad = async () => {
  let blocks: any[] = [];
  let wins: any[] = [];
  let chain: { valid: boolean | null; brokenAt?: number | null; checked: number } = { valid: null, checked: 0 };
  let stat: any = {};
  let totals: { sealed: number; with_ticket: number } = { sealed: 0, with_ticket: 0 };

  try {
    blocks = ((await recentRounds(6)) as any[]) ?? [];
  } catch {
    blocks = [];
  }
  try {
    wins = ((await recentWins(12)) as any[]) ?? [];
  } catch {
    wins = [];
  }
  try {
    totals = await chainTotals();
  } catch {
    totals = { sealed: 0, with_ticket: 0 };
  }
  try {
    const c: any = await verifyChain(200);
    chain = { valid: c?.valid ?? null, brokenAt: c?.brokenAt ?? null, checked: Number(c?.checked) || 0 };
  } catch {
    chain = { valid: null, checked: 0 };
  }
  try {
    stat = await stats();
  } catch {
    stat = {};
  }

  return {
    blocks: blocks.map((b: any) => ({
      number: Number(b.number) || 0,
      status: String(b.status || ""),
      ends_at: b.ends_at ? new Date(b.ends_at).toISOString() : null,
    })),
    wins: wins.map((w: any) => ({
      number: Number(w.number) || 0,
      winning_ticket: String(w.winning_ticket || ""),
      prev_hash: w.prev_hash ? String(w.prev_hash) : null,
      winning_score: w.winning_score ?? null,
      winner: w.winner ? String(w.winner) : null,
      ends_at: w.ends_at ? new Date(w.ends_at).toISOString() : null,
    })),
    chain,
    confirmed: Number(stat?.events_by_status?.verified ?? 0),
    students: Number(stat?.users ?? 0),
    mined: totals.with_ticket,
  };
};
