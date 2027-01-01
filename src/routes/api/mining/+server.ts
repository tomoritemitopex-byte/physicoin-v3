import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { grindAndSubmit, recordProof, roundWins, currentRound, miningDashboard } from "$lib/server/domains/rounds";
import { toErrorResponse } from "$lib/server/errors";
import { requireUuid } from "$lib/server/guard";


// Round mining: POST grinds one proof (or records yours) into the open round.
// One winner per round. GET shows your round wins.
export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const user_id = u.searchParams.get("user_id") ? requireUuid(u.searchParams.get("user_id"), "user_id") : "";
    if (u.searchParams.get("round") === "current") {
      return json({ ok: true, ...(await currentRound()) });
    }
    if (user_id) {
      const h = req.headers.get("authorization") || "";
      const token = h.startsWith("Bearer ") ? h.slice(7) : "";
      if (!token) {
        return json({ ok: false, code: "NO_TOKEN", message: "Wallet session required." }, { status: 401 });
      }
      return json({ ok: true, ...(await miningDashboard(user_id, token)) });
    }
    return json({ ok: true, ...(await currentRound()) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const h = req.headers.get("authorization") || "";
    const body = await req.json();
    if (!body.user_id) {
      return json({ ok: false, code: "MISSING_FIELDS", message: "user_id is required." }, { status: 400 });
    }
    const token = body.token || (h.startsWith("Bearer ") ? h.slice(7) : "");
    if (!token) {
      return json({ ok: false, code: "NO_TOKEN", message: "Wallet session required — fetch one from /api/auth/session first." }, { status: 401 });
    }
    if (body.nonce !== undefined || body.grid_hex || body.score !== undefined) {
      if (!Number.isInteger(body.round) || !Number.isInteger(body.nonce) || typeof body.grid_hex !== "string" || !Number.isInteger(body.score)) {
        return json({ ok: false, code: "MISSING_FIELDS", message: "round, nonce, grid_hex, and score are required for proof recording." }, { status: 400 });
      }
      const res = await recordProof(body.user_id, body.round, body.nonce, body.grid_hex, body.score, body.salt || "", token, body.ticket_hex || "", body.version || 1);
      return json({ ok: true, recorded: true, ...res }, { status: 201 });
    }
    const res = await grindAndSubmit(body.user_id, token);
    return json({ ok: true, submitted: true, ...res }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
