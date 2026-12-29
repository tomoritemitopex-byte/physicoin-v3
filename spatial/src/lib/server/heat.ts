import { getDb, isDbConfigured } from "./db";
import { BUILDINGS } from "$lib/campus";

export type HallHeat = {
  heat: Record<string, number>;
  maxCount: number;
  hottest: string | null;
  [key: string]: unknown;
};

function empty(): HallHeat {
  const heat: Record<string, number> = {};
  for (const b of BUILDINGS) heat[b.id] = 0;
  return { heat, maxCount: 0, hottest: null };
}

export async function getHallHeat(): Promise<HallHeat> {
  if (!isDbConfigured()) return empty();
  try {
    const sql = getDb();
    const rows = await sql<{ venue: string; title: string }[]>`
      SELECT venue, title FROM physi_events WHERE status = 'pending' LIMIT 500`;
    const heat: Record<string, number> = {};
    for (const b of BUILDINGS) heat[b.id] = 0;
    for (const r of rows) {
      const hay = `${r.venue || ""} ${r.title || ""}`.toLowerCase();
      for (const b of BUILDINGS) {
        if (hay.includes(b.code.toLowerCase())) {
          heat[b.id]++;
          break;
        }
      }
    }
    let maxCount = 0;
    let hottest: string | null = null;
    for (const b of BUILDINGS) {
      if (heat[b.id] > maxCount) {
        maxCount = heat[b.id];
        hottest = b.id;
      }
    }
    if (maxCount === 0) hottest = null;
    return { heat, maxCount, hottest };
  } catch {
    return empty();
  }
}
