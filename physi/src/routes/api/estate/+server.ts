import { json } from "$lib/server/http";
import { getEstate } from "$lib/server/domains/estate";
import { toErrorResponse } from "$lib/server/errors";


export async function GET() {
  try {
    return json({ ok: true, estate: await getEstate() });
  } catch (e) {
    return toErrorResponse(e);
  }
}
