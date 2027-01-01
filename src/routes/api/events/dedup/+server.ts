import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { dedupCheck } from "$lib/server/domains/misc";
import { toErrorResponse } from "$lib/server/errors";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    return json({
      ok: true,
      ...(await dedupCheck({
        title: u.searchParams.get("title") || undefined,
        venue: u.searchParams.get("venue") || undefined,
        event_date: u.searchParams.get("event_date") || undefined,
      })),
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}
