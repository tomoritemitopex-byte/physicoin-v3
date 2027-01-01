import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { eventProof } from "$lib/server/domains/proofs";
import { toErrorResponse } from "$lib/server/errors";
import { requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const event_id = requireUuid(u.searchParams.get("event_id"), "event_id");
    return json({ ok: true, ...(await eventProof(event_id)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
