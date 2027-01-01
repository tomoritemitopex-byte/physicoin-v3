import type { RequestEvent } from "@sveltejs/kit";
import { calendarIcs } from "$lib/server/domains/misc";
import { toErrorResponse } from "$lib/server/errors";
import { isUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const rawUser = u.searchParams.get("user_id") || "";
    const ics = await calendarIcs({
      user_id: isUuid(rawUser) ? rawUser : undefined,
      programme: u.searchParams.get("programme") || undefined,
      level: u.searchParams.get("level") || undefined,
    });
    return new Response(ics, {
      headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": "attachment; filename=timetable.ics" },
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}
