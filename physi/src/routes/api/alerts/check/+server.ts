import { json } from "$lib/server/http";
import type { RequestEvent } from "@sveltejs/kit";
import { upcomingAlerts } from "$lib/server/domains/misc";
import { toErrorResponse } from "$lib/server/errors";


async function handle(input: { programme?: string; level?: string }) {
  return json({ ok: true, events: await upcomingAlerts(input) });
}

export async function GET({ request: req }: RequestEvent) {
  try {
    const u = new URL(req.url);
    return handle({
      programme: u.searchParams.get("programme") || undefined,
      level: u.searchParams.get("level") || undefined,
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST({ request: req }: RequestEvent) {
  try {
    return handle(await req.json().catch(() => ({})));
  } catch (e) {
    return toErrorResponse(e);
  }
}
