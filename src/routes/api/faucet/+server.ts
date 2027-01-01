import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { getFaucetStatus } from "$lib/server/domains/faucet";
import { toErrorResponse } from "$lib/server/errors";
import { requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const user_id = requireUuid(u.searchParams.get("user_id") || u.searchParams.get("id"), "user_id");
    const status = await getFaucetStatus(user_id);
    return json({ ok: true, ...status });
  } catch (e) {
    return toErrorResponse(e);
  }
}
