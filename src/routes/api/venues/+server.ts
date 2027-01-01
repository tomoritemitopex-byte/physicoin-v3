import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { createVenue, listVenues, reviewVenue } from "$lib/server/domains/estate";
import { toErrorResponse } from "$lib/server/errors";
import { actor, cap } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    return json({ ok: true, venues: await listVenues(u.searchParams.get("status") || undefined) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    const uid = await actor(req, body, "created_by");
    return json(
      { ok: true, venue: await createVenue({ ...body, name: cap(body.name, 200), created_by: body.created_by || uid }) },
      { status: 201 }
    );
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function PATCH({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    await actor(req, body, "reviewer_id");
    if (!body.reviewer_id) {
      return json({ ok: false, code: "MISSING_FIELDS", message: "reviewer_id is required." }, { status: 400 });
    }
    return json({ ok: true, venue: await reviewVenue(body) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
