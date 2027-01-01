import { json } from "$lib/server/http";
import { consensusFeed } from "$lib/server/domains/misc";
import { toErrorResponse } from "$lib/server/errors";


export async function GET() {
  try {
    return json({ ok: true, ...(await consensusFeed()) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
