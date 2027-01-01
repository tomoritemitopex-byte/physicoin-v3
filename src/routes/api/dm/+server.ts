import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { thread, sendDM } from "$lib/server/domains/dms";
import { toErrorResponse } from "$lib/server/errors";
import { requireUuid } from "$lib/server/guard";


function tokenOf(req: Request, body?: any): string {
  if (body?.token) return body.token;
  const h = req.headers.get("authorization") || "";
  return h.startsWith("Bearer ") ? h.slice(7) : "";
}

export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const user_id = requireUuid(u.searchParams.get("user_id"), "user_id");
    // `with` may be a UUID OR a nickname — thread() resolves both. Only user_id is UUID-bound.
    const peer = u.searchParams.get("with") || "";
    return json({ ok: true, messages: await thread(user_id, peer, tokenOf(req)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    if (!body.from_user_id || !body.to) {
      return json({ ok: false, code: "MISSING_FIELDS", message: "from_user_id and to are required." }, { status: 400 });
    }
    return json(
      { ok: true, message: await sendDM({ ...body, token: tokenOf(req, body) }) },
      { status: 201 }
    );
  } catch (e) {
    return toErrorResponse(e);
  }
}
