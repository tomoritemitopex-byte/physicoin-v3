import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { echoStrength } from "$lib/server/domains/misc";
import { toErrorResponse } from "$lib/server/errors";
import { requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const event_id = requireUuid(u.searchParams.get("event_id"), "event_id");
    return json({ ok: true, ...(await echoStrength(event_id)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
