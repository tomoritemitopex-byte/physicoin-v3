import { getDb, isDbConfigured } from "$lib/server/db";
import { BUILDINGS } from "$lib/server/campus";

function maxScoreForOrder(n: number): number {
  return 4 * n * (n - 1) + n * n - 1;
}
function barCap(order: number): number {
  return Math.max(8, Math.floor(maxScoreForOrder(order) / 6));
}

export type TeleRound = {
  round: number;
  tx_count: number;
  subs: number;
  bar: number;
  difficulty: number;
  barCap: number;
  lattice_order: number;
  winning_score: number | null;
  winning_ticket: string | null;
  ticket_prefix: string | null;
  prev_hash: string | null;
  tx_root: string | null;
  status: string;
};

export type TeleFlags = {
  SATURATED: boolean;
  BAR_MAX: boolean;
  LATTICE_STALL: boolean;
  detail: {
    saturatedWindow: number[] | null;
    barMaxRounds: number[];
    stallReason: string | null;
  };
};

export async function getTelemetry(limit = 20): Promise<{
  recentRounds: TeleRound[];
  rounds: TeleRound[];
  subsCounts: Record<number, number>;
  flags: TeleFlags;
}> {
  const n = Math.min(Math.max(limit, 1), 50);
  if (!isDbConfigured()) {
    return {
      recentRounds: [],
      rounds: [],
      subsCounts: {},
      flags: {
        SATURATED: false,
        BAR_MAX: false,
        LATTICE_STALL: false,
        detail: { saturatedWindow: null, barMaxRounds: [], stallReason: null },
      },
    };
  }
  try {
    const sql = getDb();
    const rows = await sql<
      {
        number: number;
        status: string;
        winning_score: number | null;
        winning_ticket: string | null;
        prev_hash: string | null;
        tx_root: string | null;
        tx_count: number;
        lattice_order: number;
        difficulty: number;
      }[]
    >`
      SELECT number, status, winning_score, winning_ticket, prev_hash, tx_root, tx_count, lattice_order, difficulty
      FROM physi_rounds ORDER BY number DESC LIMIT ${n}
    `;
    // subs per round
    const subsCounts: Record<number, number> = {};
    if (rows.length) {
      const nums = rows.map((r) => r.number);
      const subs = await sql<{ round_number: number; c: number }[]>`
        SELECT round_number, count(*)::int AS c FROM physi_round_proofs
        WHERE round_number IN (SELECT unnest(${nums}::int[])) GROUP BY round_number
      `;
      for (const s of subs) subsCounts[s.round_number] = s.c;
    }
    // map to TeleRound ascending for window checks but keep desc for display? Provide desc order for UI (newest first)
    const desc: TeleRound[] = rows.map((r) => {
      const cap = barCap(r.lattice_order);
      const bar = Math.min(r.difficulty, cap);
      const tp = r.winning_ticket ? r.winning_ticket.slice(0, 8).toLowerCase() : null;
      return {
        round: r.number,
        tx_count: r.tx_count ?? 0,
        subs: subsCounts[r.number] ?? 0,
        bar,
        difficulty: r.difficulty,
        barCap: cap,
        lattice_order: r.lattice_order,
        winning_score: r.winning_score,
        winning_ticket: r.winning_ticket,
        ticket_prefix: tp,
        prev_hash: r.prev_hash,
        tx_root: r.tx_root,
        status: r.status,
      };
    });
    // for flag computation need ascending (chronological)
    const asc = [...desc].sort((a, b) => a.round - b.round);

    // SATURATED: 3 consecutive rounds tx_count==0 while subs>0
    let saturatedWindow: number[] | null = null;
    let SATURATED = false;
    for (let i = 0; i + 2 < asc.length; i++) {
      const w = asc.slice(i, i + 3);
      // must be consecutive numbers
      if (w[1].round !== w[0].round + 1 || w[2].round !== w[1].round + 1) continue;
      if (w.every((r) => r.tx_count === 0 && r.subs > 0)) {
        SATURATED = true;
        saturatedWindow = w.map((r) => r.round);
        break;
      }
    }

    // BAR_MAX: any round where bar == barCap (bar hits cap)
    const barMaxRounds: number[] = desc.filter((r) => r.bar >= r.barCap).map((r) => r.round);
    const BAR_MAX = barMaxRounds.length > 0;

    // LATTICE_STALL: wins flatline
    // - lattice_order unchanged for last 6 rounds (or all if fewer)
    // - OR winning_score identical for last 5 closed rounds with non-null scores
    let stallReason: string | null = null;
    let LATTICE_STALL = false;
    const closed = asc.filter((r) => r.status === "closed");
    if (closed.length >= 5) {
      const last6 = closed.slice(-6);
      const orders = new Set(last6.map((r) => r.lattice_order));
      if (orders.size === 1 && last6.length >= 5) {
        LATTICE_STALL = true;
        stallReason = `order ${last6[0].lattice_order} flat ${last6.length} rounds`;
      }
      if (!LATTICE_STALL) {
        const last5 = closed.slice(-5).filter((r) => r.winning_score !== null);
        if (last5.length >= 5) {
          const first = last5[0].winning_score;
          if (last5.every((r) => r.winning_score === first)) {
            LATTICE_STALL = true;
            stallReason = `score ${first} flat ${last5.length} rounds`;
          }
        }
      }
      // also check if no order growth over window implies stall
      if (!LATTICE_STALL) {
        const last8 = closed.slice(-8);
        if (last8.length >= 6) {
          const uniq = new Set(last8.map((r) => r.lattice_order));
          if (uniq.size === 1) {
            LATTICE_STALL = true;
            stallReason = `lattice stall ${last8[0].lattice_order}×${last8.length}`;
          }
        }
      }
    }

    const flags: TeleFlags = {
      SATURATED,
      BAR_MAX,
      LATTICE_STALL,
      detail: { saturatedWindow, barMaxRounds, stallReason },
    };
    return { recentRounds: desc, rounds: desc, subsCounts, flags };
  } catch {
    // graceful degradation for builds without DB / missing tables
    return {
      recentRounds: [],
      rounds: [],
      subsCounts: {},
      flags: {
        SATURATED: false,
        BAR_MAX: false,
        LATTICE_STALL: false,
        detail: { saturatedWindow: null, barMaxRounds: [], stallReason: null },
      },
    };
  }
}

// ── Heat Hall: pending slip heat per building ──
// Lightweight, offline-first friendly. Counts pending physi_events per
// venue/building (group by building_id via substring match on venue+title).
// Returns heat map {building_id: count, maxCount, hottest}
export type HallHeat = {
  heat: Record<string, number>;
  counts: Record<string, number>;
  maxCount: number;
  hottest: string | null;
  totalPending: number;
};

function emptyHallHeat(): HallHeat {
  const heat: Record<string, number> = {};
  for (const b of BUILDINGS) heat[b.id] = 0;
  return { heat, counts: { ...heat }, maxCount: 0, hottest: null, totalPending: 0 };
}

export async function getHallHeat(): Promise<HallHeat> {
  if (!isDbConfigured()) return emptyHallHeat();
  try {
    const sql = getDb();
    const rows = await sql<{ venue: string; title: string }[]>`
      SELECT venue, title FROM physi_events WHERE status = 'pending' LIMIT 500
    `;
    const heat: Record<string, number> = {};
    for (const b of BUILDINGS) heat[b.id] = 0;
    for (const r of rows) {
      const hay = `${r.venue || ""} ${r.title || ""}`.toLowerCase();
      let matched = false;
      for (const b of BUILDINGS) {
        if (hay.includes(b.code.toLowerCase())) {
          heat[b.id]++;
          matched = true;
          break;
        }
      }
      // venue that mentions no known code → count toward closest building via hash fallback (even spread)
      // For now, skip unmatched (keeps one-glance clean).
      void matched;
    }
    let maxCount = 0;
    let hottest: string | null = null;
    for (const b of BUILDINGS) {
      if (heat[b.id] > maxCount) {
        maxCount = heat[b.id];
        hottest = b.id;
      }
    }
    // tie-break: first encountered hottest stays; if all zero, hottest stays null
    if (maxCount === 0) hottest = null;

    // ── Alias vine heat: pending hall name disputes add to hall heat ──
    // Each pending alias dispute contributes 1 + vote count to the building
    // whose code/label/id appears in alias or canonical; unmatched disputes
    // bump the current hottest so vine activity is never invisible.
    let aliasDisputes = 0;
    try {
      const aliasRows = await sql<{ alias: string; canonical: string; votes_yes: number; votes_no: number; vc: number }[]>`
        SELECT alias, canonical, votes_yes, votes_no,
          (SELECT count(*)::int FROM physi_hall_alias_votes v WHERE v.alias_id = physi_hall_aliases.id) as vc
        FROM physi_hall_aliases WHERE status = 'pending' LIMIT 200
      `;
      aliasDisputes = aliasRows.length;
      for (const ar of aliasRows) {
        const hay = `${ar.alias || ""} ${ar.canonical || ""}`.toLowerCase();
        let target: string | null = null;
        for (const b of BUILDINGS) {
          if (
            hay.includes(b.code.toLowerCase()) ||
            hay.includes(b.id.toLowerCase()) ||
            hay.includes(b.label.toLowerCase())
          ) {
            target = b.id;
            break;
          }
        }
        const snapVotes = (Number(ar.votes_yes) || 0) + (Number(ar.votes_no) || 0);
        const liveVotes = Number(ar.vc) || 0;
        const v = Math.max(snapVotes, liveVotes);
        const add = v > 0 ? v : 1;
        if (target) {
          heat[target] += add;
        } else {
          let fallback = hottest;
          if (!fallback) {
            let m = 0;
            for (const bb of BUILDINGS) if (heat[bb.id] > m) { m = heat[bb.id]; fallback = bb.id; }
          }
          if (fallback) heat[fallback] += add;
          else heat[BUILDINGS[0].id] += add;
        }
      }
      // recalc hottest/maxCount after alias contribution
      maxCount = 0;
      hottest = null;
      for (const b of BUILDINGS) {
        if (heat[b.id] > maxCount) {
          maxCount = heat[b.id];
          hottest = b.id;
        }
      }
      if (maxCount === 0) hottest = null;
    } catch {
      // missing table or no alias heat — keep slip heat only
    }

    return { heat, counts: { ...heat }, maxCount, hottest, totalPending: rows.length + aliasDisputes };
  } catch {
    return emptyHallHeat();
  }
}
