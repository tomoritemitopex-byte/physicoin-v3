import type { RequestEvent } from "@sveltejs/kit";
import { getDb, isDbConfigured } from "$lib/server/db";
import { DomainError, actor, cap, handle, json, readJson, requireUuid } from "$lib/server/errors";
import { enroll, issueSession, revokeSession, validateSession } from "$lib/server/auth";
import { createUser, getInviteStats, getUser, getUserByNickname, walletRank } from "$lib/server/users";
import { listEvents, postEvent } from "$lib/server/events";
import { castVote, getTally } from "$lib/server/votes";
import {
  currentRound,
  grindAndSubmit,
  leaderboard,
  miningDashboard,
  recentRounds,
  recentWins,
  recordProof,
  repairRounds,
  roundNumberAt,
  verifyChain,
} from "$lib/server/rounds";
import { currentSchedule, queueSwapHint } from "$lib/server/schedule";
import { getFaucetStatus } from "$lib/server/faucet";
import { history, send } from "$lib/server/transfers";
import { sendDM, thread } from "$lib/server/dms";
import { listHalls, resolveHall, voteHall } from "$lib/server/aliases";
import { getHallHeat } from "$lib/server/heat";
import { getEstate } from "$lib/server/estate";
import { stats } from "$lib/server/stats";
import { gridToSchedule } from "$lib/campus";

function bearer(req: Request): string {
  const h = req.headers.get("authorization") || "";
  return h.startsWith("Bearer ") ? h.slice(7) : "";
}

function gridHexFromBuffer(buf: Buffer, order: number): string {
  let hex = "";
  for (let i = 0; i < buf.length; i++) hex += buf[i].toString(16).padStart(2, "0");
  return hex.slice(0, 2 * order * order);
}

function notFound(message = "Route not found.") {
  return json({ ok: false, code: "NOT_FOUND", message }, 404);
}

async function getRoute(path: string, e: RequestEvent): Promise<Response> {
  const { request, url } = e;
  switch (path) {
    case "health": {
      if (!isDbConfigured()) {
        return json({ ok: false, code: "DB_NOT_CONFIGURED", message: "DATABASE_URL is not set." }, 503);
      }
      try {
        const sql = getDb();
        await sql`SELECT 1 AS ok`;
        const [{ count }] = await sql<{ count: number }[]>`
          SELECT count(*)::int AS count FROM pg_tables
          WHERE schemaname = 'public' AND tablename LIKE 'physi_%'`;
        return json({ ok: true, db: true, physi_tables: count, at: new Date().toISOString() });
      } catch (err) {
        return json({ ok: false, code: "DB_UNREACHABLE", message: String((err as Error)?.message || err) }, 503);
      }
    }

    case "stats": {
      try {
        return json({ ok: true, ...(await stats()) });
      } catch (err) {
        const msg = String((err as Error)?.message || err);
        if (msg.includes("DB_NOT_CONFIGURED")) {
          return json({
            ok: true, users: 0, events: 0, verifications: 0, mined: 0,
            events_by_status: {}, users_7d: 0, events_7d: 0, users_new_7d: 0, events_new_7d: 0, degraded: true,
          });
        }
        throw err;
      }
    }

    case "profile": {
      const id = url.searchParams.get("id") ?? "";
      const userId = id ? requireUuid(id, "id") : null;
      const nickname = url.searchParams.get("nickname");
      const user = userId ? await getUser(userId) : nickname ? await getUserByNickname(nickname) : null;
      if (!user) return json({ ok: false, code: "NOT_FOUND", message: "Profile not found." }, 404);
      const rank = await walletRank(user.id);
      let invites;
      try {
        invites = await getInviteStats(user.id);
      } catch {
        invites = { invite_count: 0, rewarded_count: 0, earned: "0.00", invites: [] };
      }
      return json({ ok: true, user, rank: rank.rank, wallets: rank.total, invites });
    }

    case "auth/session": {
      const token = bearer(request);
      if (!token) return json({ ok: false, code: "NO_TOKEN", message: "Bearer token required." }, 401);
      return json({ ok: true, authenticated: true, ...(await validateSession(token)) });
    }

    case "timetable": {
      const events = await listEvents({
        status: url.searchParams.get("status") || undefined,
        limit: Number(url.searchParams.get("limit")) || 50,
      });
      return json({ ok: true, events, count: events.length });
    }

    case "verify": {
      const event_id = requireUuid(url.searchParams.get("event_id"), "event_id");
      return json({ ok: true, ...(await getTally(event_id)) });
    }

    case "mining": {
      const user_id = url.searchParams.get("user_id") ? requireUuid(url.searchParams.get("user_id"), "user_id") : "";
      if (url.searchParams.get("round") === "current") {
        return json({ ok: true, ...(await currentRound()) });
      }
      if (user_id) {
        const token = bearer(request);
        if (!token) return json({ ok: false, code: "NO_TOKEN", message: "Wallet session required." }, 401);
        return json({ ok: true, ...(await miningDashboard(user_id, token)) });
      }
      return json({ ok: true, ...(await currentRound()) });
    }

    case "rounds": {
      const limit = Number(url.searchParams.get("limit")) || 20;
      const round = url.searchParams.get("round");
      if (round && !Number.isNaN(Number(round))) {
        const n = Number(round);
        const sql = getDb();
        const [r] = await sql<any[]>`
          SELECT number, status, winning_score, winning_ticket, prev_hash, tx_root, tx_count,
            lattice_order, difficulty, reward::text, winner_user_id, closed_at
          FROM physi_rounds WHERE number = ${n} LIMIT 1`;
        if (!r) return json({ ok: false, code: "NOT_FOUND", message: "Round not found." }, 404);
        const txs = await sql`
          SELECT e.id, e.title, e.venue, e.event_date, e.status
          FROM physi_block_txs b JOIN physi_events e ON e.id = b.event_id
          WHERE b.round_number = ${n} ORDER BY e.created_at`;
        let grid_hex: string | null = null;
        let lattice_order = r.lattice_order;
        let lattice_preview: unknown = null;
        try {
          const [sv] = await sql<{ grid: Buffer; lattice_order: number }[]>`
            SELECT grid, lattice_order FROM physi_schedule_versions WHERE version = ${n} LIMIT 1`;
          if (sv?.grid) {
            lattice_order = sv.lattice_order;
            grid_hex = gridHexFromBuffer(sv.grid, sv.lattice_order);
            lattice_preview = gridToSchedule(grid_hex, sv.lattice_order);
          } else if (r.winning_ticket) {
            const [pr] = await sql<{ grid: Buffer; lattice_order: number }[]>`
              SELECT p.grid, rr.lattice_order FROM physi_round_proofs p
              JOIN physi_rounds rr ON rr.number = p.round_number
              WHERE p.round_number = ${n} AND p.ticket_hex = ${r.winning_ticket} LIMIT 1`;
            if (pr?.grid) {
              lattice_order = pr.lattice_order;
              grid_hex = gridHexFromBuffer(pr.grid, pr.lattice_order);
              lattice_preview = gridToSchedule(grid_hex, pr.lattice_order);
            }
          }
        } catch {}
        return json({ ok: true, block: r, txs, grid_hex, lattice_order, lattice_preview });
      }
      if (url.searchParams.get("view") === "leaders") {
        const includeTest = url.searchParams.get("lab") === "1";
        return json({ ok: true, leaders: await leaderboard(limit, includeTest) });
      }
      if (url.searchParams.get("view") === "wins") {
        return json({ ok: true, wins: await recentWins(limit) });
      }
      if (url.searchParams.get("view") === "chain") {
        return json({ ok: true, ...(await verifyChain(limit)) });
      }
      await repairRounds();
      return json({ ok: true, rounds: await recentRounds(limit) });
    }

    case "schedule":
      return json({ ok: true, ...(await currentSchedule()) });

    case "faucet": {
      const user_id = requireUuid(url.searchParams.get("user_id") || url.searchParams.get("id"), "user_id");
      return json({ ok: true, ...(await getFaucetStatus(user_id)) });
    }

    case "wallet/send": {
      const token = bearer(request);
      if (!token) throw new DomainError("NO_TOKEN", "Wallet session required.", 401);
      const user_id = requireUuid(url.searchParams.get("user_id"), "user_id");
      const { user_id: me } = await validateSession(token);
      if (me !== user_id) throw new DomainError("NOT_YOURS", "This session cannot read that wallet.", 403);
      return json({ ok: true, transfers: await history(user_id) });
    }

    case "dm": {
      const user_id = requireUuid(url.searchParams.get("user_id"), "user_id");
      const peer = url.searchParams.get("with") || "";
      return json({ ok: true, messages: await thread(user_id, peer, bearer(request)) });
    }

    case "halls/alias":
      return json({ ok: true, proposals: await listHalls(url.searchParams.get("status") || undefined) });

    case "halls/resolve":
      return json({ ok: true, ...(await resolveHall(url.searchParams.get("alias") || "")) });

    case "halls/heat": {
      const heat = await getHallHeat();
      return json({ ok: true, ...heat, ...heat.heat });
    }

    case "estate":
      return json({ ok: true, estate: await getEstate() });

    default:
      return notFound();
  }
}

async function postRoute(path: string, e: RequestEvent): Promise<Response> {
  const { request } = e;
  const body = await readJson(request);
  const token = body.token || bearer(request);

  switch (path) {
    case "profile": {
      const user = await createUser(body);
      return json({ ok: true, user }, 201);
    }

    case "auth/session": {
      if (!body.user_id) return json({ ok: false, code: "MISSING_FIELDS", message: "user_id is required." }, 400);
      if (body.enroll === true) {
        return json({ ok: true, enrolled: true, ...(await enroll(body.user_id, body.password || "")) }, 201);
      }
      return json({ ok: true, ...(await issueSession(body.user_id, body.password || "")) }, 201);
    }

    case "auth/logout": {
      if (!token) return json({ ok: false, code: "NO_TOKEN", message: "Token required." }, 400);
      return json({ ok: true, ...(await revokeSession(token)) });
    }

    case "timetable": {
      const uid = await actor(request, body, "created_by");
      const res = await postEvent({
        ...body,
        title: cap(body.title, 200),
        venue: cap(body.venue, 200),
        event_date: cap(body.event_date, 40),
        event_time: cap(body.event_time, 20),
        scope_type: cap(body.scope_type, 40),
        scope_value: body.scope_value ? cap(body.scope_value, 120) : null,
        created_by: body.created_by || uid,
      });
      if ("duplicate" in res) return json({ ok: true, duplicate: true, existing: res.existing });

      let mining: { via?: string; round?: number; skipped?: string } | null = null;
      const hasTicket = body.ticket_hex && body.salt !== undefined && body.nonce !== undefined && body.grid_hex && body.score !== undefined;
      try {
        if (token && uid) {
          if (hasTicket) {
            const rnd = typeof body.round === "number" ? body.round : roundNumberAt(Date.now());
            try {
              await recordProof(uid, rnd, Number(body.nonce), String(body.grid_hex), Number(body.score), String(body.salt), token, String(body.ticket_hex), Number(body.version) || 1);
              mining = { via: "ticket", round: rnd };
            } catch (err: any) {
              if (["RATE_LIMITED", "PROOF_BUDGET_EXHAUSTED", "ROUND_CLOSED", "BAD_PROOF"].includes(err?.code)) {
                mining = { via: "ticket", skipped: err.code };
              } else throw err;
            }
          } else if (body._mine !== false) {
            try {
              const gr = await grindAndSubmit(uid, token);
              mining = { via: "auto", round: (gr as any).round };
            } catch (err: any) {
              if (["RATE_LIMITED", "PROOF_BUDGET_EXHAUSTED", "ROUND_CLOSED", "DUPLICATE_PROOF"].includes(err?.code)) {
                mining = { via: "auto", skipped: err.code };
              } else throw err;
            }
          }
        }
      } catch (err) {
        console.error("[timetable mining]", String((err as Error)?.message || err).slice(0, 200));
      }
      return json({ ok: true, event: res.event, mining }, 201);
    }

    case "verify": {
      const uid = await actor(request, body, "verifier_id");
      const { tally } = await castVote({
        verifier_id: body.verifier_id || uid,
        event_id: body.event_id,
        vote: body.vote,
      });
      return json({ ok: true, ...tally });
    }

    case "mining": {
      if (!body.user_id) return json({ ok: false, code: "MISSING_FIELDS", message: "user_id is required." }, 400);
      if (!token) return json({ ok: false, code: "NO_TOKEN", message: "Wallet session required — fetch one from /api/auth/session first." }, 401);
      if (body.nonce !== undefined || body.grid_hex || body.score !== undefined) {
        if (!Number.isInteger(body.round) || !Number.isInteger(body.nonce) || typeof body.grid_hex !== "string" || !Number.isInteger(body.score)) {
          return json({ ok: false, code: "MISSING_FIELDS", message: "round, nonce, grid_hex, and score are required for proof recording." }, 400);
        }
        const res = await recordProof(body.user_id, body.round, body.nonce, body.grid_hex, body.score, body.salt || "", token, body.ticket_hex || "", body.version || 1);
        return json({ ok: true, recorded: true, ...res }, 201);
      }
      const res = await grindAndSubmit(body.user_id, token);
      return json({ ok: true, submitted: true, ...res }, 201);
    }

    case "schedule": {
      if (!body.venue || !body.period) {
        return json({ ok: false, code: "MISSING_FIELDS", message: "venue and period are required." }, 400);
      }
      if (!isDbConfigured()) {
        return json({ ok: false, code: "DB_NOT_CONFIGURED", message: "DATABASE_URL is not set." }, 503);
      }
      const proposer_id = body.proposer_id || body.user_id || null;
      try {
        const saved = await queueSwapHint({
          venue: String(body.venue),
          period: String(body.period),
          from_venue: body.from_venue ? String(body.from_venue).slice(0, 80) : null,
          from_period: body.from_period ? String(body.from_period).slice(0, 20) : null,
          proposer_id: proposer_id ? String(proposer_id) : null,
          note: body.note ? String(body.note).slice(0, 200) : null,
        });
        return json({
          ok: true, queued: true, persisted: true, id: saved.id,
          note: "Swap queued as a hint for future schedule versions. Not an instant move — hints are consumed when the next block is mined.",
          hint: { venue: saved.venue, period: saved.period, from_venue: saved.from_venue, from_period: saved.from_period },
          pending: saved,
        });
      } catch (err: any) {
        const msg = String(err?.message || "");
        if (msg.includes("does not exist") || msg.includes("relation") || msg.includes("pending_swaps")) {
          return json({
            ok: true, queued: true, persisted: false, code: "MIGRATION_PENDING",
            note: "Swap queued as a hint for future schedule versions. Pending-swaps storage is not migrated yet.",
            hint: { venue: String(body.venue).slice(0, 80), period: String(body.period).slice(0, 20) },
          });
        }
        throw err;
      }
    }

    case "wallet/send": {
      const res = await send({ ...body, token });
      return json({ ok: true, ...res }, 201);
    }

    case "dm": {
      if (!body.from_user_id || !body.to) {
        return json({ ok: false, code: "MISSING_FIELDS", message: "from_user_id and to are required." }, 400);
      }
      return json({ ok: true, message: await sendDM({ ...body, token }) }, 201);
    }

    case "halls/alias": {
      const uid = await actor(request, body, "voter_id");
      const res = await voteHall({ ...body, voter_id: body.voter_id || uid });
      return json({ ok: true, ...res }, 201);
    }

    case "verify-weight":
      return notFound();

    default:
      return notFound();
  }
}

export async function GET(event: RequestEvent): Promise<Response> {
  const path = (event.params.path || "").replace(/^\/+|\/+$/g, "");
  return handle(() => getRoute(path, event));
}

export async function POST(event: RequestEvent): Promise<Response> {
  const path = (event.params.path || "").replace(/^\/+|\/+$/g, "");
  return handle(() => postRoute(path, event));
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: { allow: "GET, POST, OPTIONS" } });
}
