import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { castVote, getTally } from "$lib/server/domains/votes";
import { toErrorResponse } from "$lib/server/errors";
import { actor, requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const event_id = requireUuid(u.searchParams.get("event_id"), "event_id");
    return json({ ok: true, ...(await getTally(event_id)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    const uid = await actor(req, body, "verifier_id");
    const { tally } = await castVote({ ...body, verifier_id: body.verifier_id || uid });
    return json({ ok: true, ...tally });
  } catch (e) {
    return toErrorResponse(e);
  }
}
