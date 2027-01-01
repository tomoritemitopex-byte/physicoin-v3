import { json } from "$lib/server/http";
import { ghostDots } from "$lib/server/domains/misc";
import { toErrorResponse } from "$lib/server/errors";


export async function GET() {
  try {
    return json({ ok: true, ...(await ghostDots()) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
