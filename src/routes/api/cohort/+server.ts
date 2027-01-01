import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { cohortInfo } from "$lib/server/domains/misc";
import { toErrorResponse } from "$lib/server/errors";
import { requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const user_id = requireUuid(u.searchParams.get("user_id"), "user_id");
    return json({ ok: true, ...(await cohortInfo(user_id)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
