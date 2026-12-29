import { NextResponse } from "next/server";
import { getDb, isDbConfigured } from "@/lib/db";
import { toErrorResponse } from "@/lib/errors";

export const dynamic = "force-dynamic";

// System status for the campus admin desk: what the estate runs on.
// Booleans and counts only — secret values never leave the server.

export type CampusSystemStatus = {
  database_url_set: boolean;
  database_connected: boolean;
  auth_secret_set: boolean;
  ai_url_set: boolean;
  ai_key_set: boolean;
  ai_model_set: boolean;
  pending_schools: number | null;
  active_disputes: number | null;
};

export async function GET() {
  try {
    const status: CampusSystemStatus = {
      database_url_set: isDbConfigured(),
      database_connected: false,
      auth_secret_set: !!process.env.AUTH_SECRET,
      ai_url_set: !!process.env.AI_API_URL,
      ai_key_set: !!process.env.AI_API_KEY,
      ai_model_set: !!process.env.AI_MODEL,
      pending_schools: null,
      active_disputes: null,
    };

    if (isDbConfigured()) {
      try {
        const sql = getDb();
        await sql`SELECT 1`;
        status.database_connected = true;
        const [s] = await sql<{ count: number }[]>`
          SELECT count(*)::int AS count FROM physi_schools WHERE status = 'pending'`;
        const [d] = await sql<{ count: number }[]>`
          SELECT count(*)::int AS count FROM physi_school_disputes WHERE status = 'active'`;
        status.pending_schools = s?.count ?? 0;
        status.active_disputes = d?.count ?? 0;
      } catch {
        status.database_connected = false;
      }
    }

    return NextResponse.json({ ok: true, system: status });
  } catch (e) {
    return toErrorResponse(e);
  }
}
