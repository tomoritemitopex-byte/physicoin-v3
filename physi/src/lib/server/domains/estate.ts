import { getDb } from "$lib/server/db";
import { DomainError } from "./users";
import { cap } from "$lib/server/guard";

// The Estate: the campus directory made physical. Schools are houses,
// departments are the rooms inside them, venues are places on the grounds.
// Creator rulings are recorded in physi_creator_log — anonymous by design:
// powers bind to the action, never to a name. The Seal is the signature.

export type EstateHouse = {
  id: string;
  name: string;
  status: string;
  event_count: number;
  departments: {
    id: string;
    name: string;
    years: number;
    status: string;
    event_count: number;
  }[];
};

export type EstateVenue = {
  id: string;
  name: string;
  kind: string;
  status: string;
  school_id: string | null;
};

export type CreatorRuling = {
  id: string;
  action: string;
  target_type: string;
  target_label: string;
  note: string | null;
  seal: string;
  created_at: string;
};

export type Estate = {
  houses: EstateHouse[];
  foundations: { id: string; name: string; department_count: number }[];
  venues: EstateVenue[];
  rulings: CreatorRuling[];
  active_disputes: number;
};

export async function getEstate(): Promise<Estate> {
  const sql = getDb();
  const [schools, depts, venues, rulings, disputes] = await Promise.all([
    sql<{ id: string; name: string; status: string; event_count: number }[]>`
      SELECT id, name, status, event_count FROM physi_schools
      WHERE status IN ('verified', 'pending')
      ORDER BY event_count DESC, name ASC LIMIT 120`,
    sql<{ id: string; school_id: string; name: string; years: number; status: string; event_count: number }[]>`
      SELECT id, school_id, name, years, status, event_count FROM physi_school_departments
      WHERE status IN ('verified', 'pending')
      ORDER BY event_count DESC, name ASC LIMIT 600`,
    sql<EstateVenue[]>`
      SELECT id, name, kind, status, school_id FROM physi_venues
      WHERE status IN ('verified', 'pending')
      ORDER BY status ASC, name ASC LIMIT 80`,
    sql<CreatorRuling[]>`
      SELECT id, action, target_type, target_label, note, seal, created_at
      FROM physi_creator_log ORDER BY created_at DESC LIMIT 12`,
    sql<{ count: number }[]>`SELECT count(*)::int AS count FROM physi_school_disputes WHERE status = 'active'`,
  ]);

  const bySchool = new Map<string, EstateHouse>();
  for (const s of schools) {
    bySchool.set(s.id, { ...s, departments: [] });
  }
  for (const d of depts) {
    const house = bySchool.get(d.school_id);
    if (house) {
      house.departments.push({
        id: d.id,
        name: d.name,
        years: d.years,
        status: d.status,
        event_count: d.event_count,
      });
    }
  }

  const houses: EstateHouse[] = [];
  const foundations: { id: string; name: string; department_count: number }[] = [];
  for (const s of schools) {
    const house = bySchool.get(s.id)!;
    if (s.status === "verified") houses.push(house);
    else foundations.push({ id: s.id, name: s.name, department_count: house.departments.length });
  }

  return {
    houses,
    foundations,
    venues,
    rulings,
    active_disputes: disputes[0]?.count ?? 0,
  };
}

export async function listVenues(status?: string) {
  const sql = getDb();
  if (status) {
    return await sql`
      SELECT id, name, kind, school_id, status, created_at FROM physi_venues
      WHERE status = ${status} ORDER BY created_at DESC LIMIT 100`;
  }
  return await sql`
    SELECT id, name, kind, school_id, status, created_at FROM physi_venues
    ORDER BY created_at DESC LIMIT 100`;
}

export async function createVenue(input: { name: string; kind?: string; school_id?: string | null; created_by?: string | null }) {
  const name = String(input.name || "").trim();
  if (!name) throw new DomainError("MISSING_FIELDS", "name is required.");
  const kind = String(input.kind || "hall");
  if (!["hall", "lecture_theatre", "lab", "clinic", "gate", "field", "hostel"].includes(kind)) {
    throw new DomainError("BAD_KIND", "Unknown venue kind.");
  }
  const sql = getDb();
  try {
    const [v] = await sql`
      INSERT INTO physi_venues (name, kind, school_id, created_by)
      VALUES (${name}, ${kind}, ${input.school_id || null}, ${input.created_by || null})
      RETURNING id, name, kind, status`;
    await recordRuling({
      action: "venue_added",
      target_type: "venue",
      target_id: v.id,
      target_label: name,
      note: `a new ${kind.replace("_", " ")} was staked out on the estate`,
    });
    return v;
  } catch (e) {
    if (String((e as Error)?.message || "").includes("duplicate")) {
      throw new DomainError("DUPLICATE_VENUE", "That venue already exists.", 409);
    }
    throw e;
  }
}

export async function reviewVenue(input: { id: string; status: string; reviewer_id: string; rejection_reason?: string }) {
  if (!["verified", "rejected"].includes(input.status)) {
    throw new DomainError("BAD_STATUS", "status must be verified or rejected.");
  }
  const sql = getDb();
  const rows = await sql<{ name: string }[]>`SELECT name FROM physi_venues WHERE id = ${input.id} LIMIT 1`;
  if (!rows[0]) throw new DomainError("NOT_FOUND", "Venue not found.", 404);
  const [v] = await sql`
    UPDATE physi_venues
    SET status = ${input.status}, verified_by = ${input.reviewer_id}, verified_at = NOW(),
      rejection_reason = ${input.rejection_reason || null}, updated_at = NOW()
    WHERE id = ${input.id}
    RETURNING id, name, status`;
  await recordRuling({
    action: input.status === "verified" ? "venue_verified" : "venue_rejected",
    target_type: "venue",
    target_id: v.id,
    target_label: rows[0].name,
    note: input.status === "verified" ? "the ground is real — the estate accepts it" : input.rejection_reason || null,
  });
  return v;
}

export async function recordRuling(input: {
  action: CreatorRuling["action"];
  target_type: CreatorRuling["target_type"];
  target_id?: string | null;
  target_label: string;
  note?: string | null;
}) {
  const sql = getDb();
  await sql`
    INSERT INTO physi_creator_log (action, target_type, target_id, target_label, note)
    VALUES (${input.action}, ${input.target_type}, ${input.target_id || null}, ${cap(input.target_label, 200) || "the estate"}, ${input.note ? cap(input.note, 400) : null})`;
}

/** Best-effort ruling log: a failed log never breaks the primary action. */
export async function tryRecordRuling(input: Parameters<typeof recordRuling>[0]) {
  try {
    await recordRuling(input);
  } catch {
    /* the estate forgets a footnote before it breaks a ruling */
  }
}
