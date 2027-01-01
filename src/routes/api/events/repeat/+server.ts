import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { repeatSchedule } from "$lib/server/domains/misc";
import { toErrorResponse } from "$lib/server/errors";
import { actor } from "$lib/server/guard";


export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    const uid = await actor(req, body, "user_id");
    if (!body.user_id || body.user_id !== uid) {
      return json({ ok: false, code: "MISSING_FIELDS", message: "user_id is required." }, { status: 400 });
    }
    return json({ ok: true, ...(await repeatSchedule(body.user_id, body.scope_value)) }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
