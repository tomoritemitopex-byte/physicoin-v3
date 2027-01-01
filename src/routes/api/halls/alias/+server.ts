import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { voteHall, listHalls } from "$lib/server/domains/aliases";
import { toErrorResponse } from "$lib/server/errors";
import { actor } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    return json({ ok: true, proposals: await listHalls(u.searchParams.get("status") || undefined) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    const uid = await actor(req, body, "voter_id");
    const res = await voteHall({ ...body, voter_id: body.voter_id || uid });
    return json({ ok: true, ...res }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
