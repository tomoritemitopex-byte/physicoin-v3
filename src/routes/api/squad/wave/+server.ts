import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { wave, inbox } from "$lib/server/domains/squad";
import { toErrorResponse } from "$lib/server/errors";
import { actor, requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const user_id = requireUuid(u.searchParams.get("user_id"), "user_id");
    return json({ ok: true, waves: await inbox(user_id) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    const uid = await actor(req, body, "from_user");
    if (!body.from_user || body.from_user !== uid) {
      return json({ ok: false, code: "MISSING_FIELDS", message: "from_user is required." }, { status: 400 });
    }
    return json({ ok: true, wave: await wave(body) }, { status: 201 });  } catch (e) {
    return toErrorResponse(e);
  }
}
