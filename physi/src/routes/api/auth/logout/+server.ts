import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { revokeSession } from "$lib/server/domains/auth";
import { toErrorResponse } from "$lib/server/errors";


export async function POST({ request: req }: RequestEvent) {
  try {
    const h = req.headers.get("authorization") || "";
    const body = await req.json().catch(() => ({} as any));
    const token = body.token || (h.startsWith("Bearer ") ? h.slice(7) : "");
    if (!token) {
      return json({ ok: false, code: "NO_TOKEN", message: "Token required." }, { status: 400 });
    }
    return json({ ok: true, ...(await revokeSession(token)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
