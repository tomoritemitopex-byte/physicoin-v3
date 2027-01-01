import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { voteProf } from "$lib/server/domains/aliases";
import { toErrorResponse } from "$lib/server/errors";
import { actor } from "$lib/server/guard";


export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    const uid = await actor(req, body, "voter_id");
    const res = await voteProf({ ...body, voter_id: body.voter_id || uid });
    return json({ ok: true, ...res }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
