import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { streakHeatmap } from "$lib/server/domains/misc";
import { toErrorResponse } from "$lib/server/errors";
import { requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const user_id = requireUuid(u.searchParams.get("user_id"), "user_id");
    const days = Number(u.searchParams.get("days")) || 30;
    return json({ ok: true, ...(await streakHeatmap(user_id, days)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
