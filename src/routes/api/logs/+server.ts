import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { getLogs } from "$lib/server/log";


export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    return json({ ok: true, ...getLogs(Number(u.searchParams.get("limit")) || 100) });
  } catch {
    return json({ ok: false, code: "INTERNAL", message: "Something went wrong." }, { status: 500 });
  }
}
