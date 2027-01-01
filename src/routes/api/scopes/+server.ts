import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { voteScope, getScopeStatus } from "$lib/server/domains/aliases";
import { toErrorResponse } from "$lib/server/errors";
import { actor } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const a = u.searchParams.get("a") || "";
    const b = u.searchParams.get("b") || "";
    if (!a || !b) {
      return json({ ok: false, code: "MISSING_FIELDS", message: "a and b are required." }, { status: 400 });
    }
    return json({ ok: true, ...(await getScopeStatus(a, b)) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    const uid = await actor(req, body, "voter_id");
    const res = await voteScope({ ...body, voter_id: body.voter_id || uid });
    return json({ ok: true, ...res }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
