import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { drop, feed } from "$lib/server/domains/notes";
import { toErrorResponse } from "$lib/server/errors";
import { actorOptional, cap, isUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const viewer = u.searchParams.get("viewer_id") || "";
    return json({
      ok: true,
      notes: await feed({
        building_id: u.searchParams.get("building_id") || undefined,
        level: u.searchParams.get("level") || undefined,
        viewer_id: isUuid(viewer) ? viewer : undefined,
      }),
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    await actorOptional(req, body, "uploader_id");
    return json({ ok: true, note: await drop({ ...body, title: cap(body.title, 200) }) }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
