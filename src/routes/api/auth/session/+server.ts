import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { issueSession, validateSession, enroll } from "$lib/server/domains/auth";
import { toErrorResponse } from "$lib/server/errors";


export async function GET({ request: req }: RequestEvent) {
  try {
    const h = req.headers.get("authorization") || "";
    const token = h.startsWith("Bearer ") ? h.slice(7) : "";
    if (!token) {
      return json({ ok: false, code: "NO_TOKEN", message: "Bearer token required." }, { status: 401 });
    }
    return json({ ok: true, authenticated: true, ...(await validateSession(token)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    if (!body.user_id) {
      return json({ ok: false, code: "MISSING_FIELDS", message: "user_id is required." }, { status: 400 });
    }
    // Enroll (one-time, only while no password exists) or log in.
    if (body.enroll === true) {
      return json({ ok: true, enrolled: true, ...(await enroll(body.user_id, body.password || "")) }, { status: 201 });
    }
    return json({ ok: true, ...(await issueSession(body.user_id, body.password || "")) }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
