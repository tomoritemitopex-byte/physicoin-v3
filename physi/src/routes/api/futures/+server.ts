import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { stake, listOpenFutures, listFutures } from "$lib/server/domains/futures";
import { toErrorResponse } from "$lib/server/errors";
import { requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const event_id = requireUuid(u.searchParams.get("event_id"), "event_id");
    const status = u.searchParams.get("status") || undefined;
    // Default: list open futures for the event
    const futures = status ? await listFutures(event_id, status) : await listOpenFutures(event_id);
    return json({ ok: true, futures, count: futures.length, event_id });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json().catch(() => ({}));
    const h = req.headers.get("authorization") || "";
    const token = body.token || (h.startsWith("Bearer ") ? h.slice(7) : "");
    const event_id = body.event_id;
    const staker_id = body.staker_id || body.user_id;
    const direction = body.direction;

    if (!event_id || !staker_id || !direction) {
      return json(
        { ok: false, code: "MISSING_FIELDS", message: "event_id, staker_id and direction are required." },
        { status: 400 }
      );
    }

    const future = await stake(event_id, staker_id, direction, token);
    return json({ ok: true, future }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
