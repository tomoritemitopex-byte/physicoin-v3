import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { resolveProf } from "$lib/server/domains/aliases";
import { toErrorResponse } from "$lib/server/errors";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const name = u.searchParams.get("name") || u.searchParams.get("prof") || "";
    return json({ ok: true, ...(await resolveProf(name)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
