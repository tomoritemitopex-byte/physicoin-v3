import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { send, history } from "$lib/server/domains/transfers";
import { toErrorResponse } from "$lib/server/errors";
import { validateSession } from "$lib/server/domains/auth";
import { DomainError } from "$lib/server/domains/users";
import { requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const h = req.headers.get("authorization") || "";
    const token = h.startsWith("Bearer ") ? h.slice(7) : "";
    if (!token) {
      throw new DomainError("NO_TOKEN", "Wallet session required.", 401);
    }
    const user_id = requireUuid(u.searchParams.get("user_id"), "user_id");
    const { user_id: me } = await validateSession(token);
    if (me !== user_id) {
      throw new DomainError("NOT_YOURS", "This session cannot read that wallet.", 403);
    }
    return json({ ok: true, transfers: await history(user_id) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const h = req.headers.get("authorization") || "";
    const body = await req.json();
    const token = body.token || (h.startsWith("Bearer ") ? h.slice(7) : "");
    const res = await send({ ...body, token });
    return json({ ok: true, ...res }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
