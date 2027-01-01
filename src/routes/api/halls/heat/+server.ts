import { json } from "$lib/server/http";
import { getHallHeat } from "$lib/server/domains/telemetry";


export async function GET() {
  try {
    const heat = await getHallHeat();
    // flat shape requested: {building_id: count, maxCount, hottest}
    // also include heat map for client
    return json({ ok: true, ...heat, ...heat.heat });
  } catch (e) {
    return json({ ok: false, code: "INTERNAL", message: String((e as Error)?.message || e) }, { status: 500 });
  }
}
