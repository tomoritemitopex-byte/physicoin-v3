import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { resolveHall } from "$lib/server/domains/aliases";
import { toErrorResponse } from "$lib/server/errors";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const alias = u.searchParams.get("alias") || "";
    return json({ ok: true, ...(await resolveHall(alias)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
