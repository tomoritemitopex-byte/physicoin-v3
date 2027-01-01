import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { dayHeader } from "$lib/server/domains/proofs";
import { toErrorResponse } from "$lib/server/errors";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    return json({ ok: true, header: await dayHeader(u.searchParams.get("date") || undefined) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
