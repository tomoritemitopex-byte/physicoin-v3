import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { report, status, recent } from "$lib/server/domains/bunk";
import { toErrorResponse } from "$lib/server/errors";
import { actorOptional, requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const event_id = u.searchParams.get("event_id");
    if (!event_id) return json({ ok: true, recent: await recent() });
    return json({ ok: true, ...(await status(requireUuid(event_id, "event_id"))) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    // Anonymous reports allowed; a NAMED reporter must own the session.
    await actorOptional(req, body, "reporter_id");
    return json({ ok: true, ...(await report(body)) }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
