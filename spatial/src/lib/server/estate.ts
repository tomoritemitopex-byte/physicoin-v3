import { getDb } from "./db";

export type EstateHouse = {
  id: string;
  name: string;
  status: string;
  event_count: number;
  departments: { id: string; name: string; years: number; status: string; event_count: number }[];
};

export type Estate = {
  houses: EstateHouse[];
  foundations: { id: string; name: string; department_count: number }[];
  venues: { id: string; name: string; kind: string; status: string; school_id: string | null }[];
  rulings: { id: string; action: string; target_type: string; target_label: string; note: string | null; seal: string; created_at: string }[];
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
    sql<Estate["venues"]>`
      SELECT id, name, kind, status, school_id FROM physi_venues
      WHERE status IN ('verified', 'pending')
      ORDER BY status ASC, name ASC LIMIT 80`,
    sql<Estate["rulings"]>`
      SELECT id, action, target_type, target_label, note, seal, created_at
      FROM physi_creator_log ORDER BY created_at DESC LIMIT 12`,
    sql<{ count: number }[]>`SELECT count(*)::int AS count FROM physi_school_disputes WHERE status = 'active'`,
  ]);

  const bySchool = new Map<string, EstateHouse>();
  for (const s of schools) bySchool.set(s.id, { ...s, departments: [] });
  for (const d of depts) {
    const house = bySchool.get(d.school_id);
    if (house) {
      house.departments.push({ id: d.id, name: d.name, years: d.years, status: d.status, event_count: d.event_count });
    }
  }
  const houses: EstateHouse[] = [];
  const foundations: Estate["foundations"] = [];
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
