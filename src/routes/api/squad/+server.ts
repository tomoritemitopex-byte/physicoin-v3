import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { ping, heat } from "$lib/server/domains/squad";
import { toErrorResponse } from "$lib/server/errors";
import { actor, isUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    return json({
      ok: true,
      ...(await heat({
        programme: u.searchParams.get("programme") || undefined,
        level: u.searchParams.get("level") || undefined,
        viewer_id: isUuid(u.searchParams.get("viewer_id") || "") ? u.searchParams.get("viewer_id") || "" : undefined,
      })),
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    const uid = await actor(req, body, "user_id");
    return json({ ok: true, ping: await ping({ ...body, user_id: body.user_id || uid }) }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
