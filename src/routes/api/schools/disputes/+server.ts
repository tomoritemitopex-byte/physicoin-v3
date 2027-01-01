import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { createDispute, listDisputes, resolveDispute } from "$lib/server/domains/schools";
import { toErrorResponse } from "$lib/server/errors";
import { anySession, actor } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    return json({ ok: true, disputes: await listDisputes(u.searchParams.get("status") || undefined) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    await anySession(req);
    return json({ ok: true, dispute: await createDispute(body) }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function PATCH({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    await actor(req, body, "resolved_by");
    if (!body.resolved_by) {
      return json({ ok: false, code: "MISSING_FIELDS", message: "resolved_by is required." }, { status: 400 });
    }
    return json({ ok: true, ...(await resolveDispute(body)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
