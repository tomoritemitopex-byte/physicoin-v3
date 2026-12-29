import { getDb } from "./db";

export async function stats() {
  const sql = getDb();
  let users = 0,
    events = 0,
    verifications = 0,
    mined = 0;
  let users_7d = 0,
    events_7d = 0;
  try {
    const [u] = await sql<{
      users: number;
      events: number;
      verifications: number;
      mined: number;
      users_7d: number;
      events_7d: number;
    }[]>`
      SELECT (SELECT count(*)::int FROM physi_users) AS users,
        (SELECT count(*)::int FROM physi_users WHERE created_at >= NOW() - INTERVAL '7 days') AS users_7d,
        (SELECT count(*)::int FROM physi_events) AS events,
        (SELECT count(*)::int FROM physi_events WHERE created_at >= NOW() - INTERVAL '7 days') AS events_7d,
        (SELECT count(*)::int FROM physi_verifications) AS verifications,
        (SELECT count(*)::int FROM physi_mining_logs) AS mined`;
    users = Number(u.users ?? 0);
    events = Number(u.events ?? 0);
    verifications = Number(u.verifications ?? 0);
    mined = Number(u.mined ?? 0);
    users_7d = Number(u.users_7d ?? 0);
    events_7d = Number(u.events_7d ?? 0);
  } catch {
    try {
      const [u2] = await sql<{ users: number; events: number; verifications: number; mined: number }[]>`
        SELECT (SELECT count(*)::int FROM physi_users) AS users,
          (SELECT count(*)::int FROM physi_events) AS events,
          (SELECT count(*)::int FROM physi_verifications) AS verifications,
          (SELECT count(*)::int FROM physi_mining_logs) AS mined`;
      users = Number(u2.users ?? 0);
      events = Number(u2.events ?? 0);
      verifications = Number(u2.verifications ?? 0);
      mined = Number(u2.mined ?? 0);
    } catch {}
  }
  const byStatus = await sql<{ status: string; c: number }[]>`
    SELECT status, count(*)::int AS c FROM physi_events GROUP BY status`;
  const events_by_status: Record<string, number> = {};
  for (const r of byStatus) events_by_status[r.status] = Number(r.c);
  return {
    users,
    events,
    verifications,
    mined,
    events_by_status,
    users_7d,
    events_7d,
    users_new_7d: users_7d,
    events_new_7d: events_7d,
  };
}
