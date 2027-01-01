import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { createDepartment, listDepartments } from "$lib/server/domains/schools";
import { toErrorResponse } from "$lib/server/errors";
import { actor, cap, requireUuid } from "$lib/server/guard";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    const school_id = requireUuid(u.searchParams.get("school_id"), "school_id");
    return json({ ok: true, departments: await listDepartments(school_id) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    const body = await req.json();
    const uid = await actor(req, body, "created_by");
    return json({ ok: true, department: await createDepartment({ ...body, name: cap(body.name, 200), created_by: body.created_by || uid }) }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
