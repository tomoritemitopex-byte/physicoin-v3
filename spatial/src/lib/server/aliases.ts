import { getDb } from "./db";
import { DomainError } from "./errors";
import { voterWeight } from "./votes";

// Peer name resolution: 8 weight quorum AND 70% agreement -> resolved.

const QUORUM = 8;
const AGREEMENT = 0.7;
const norm = (s: string) => String(s || "").trim().toLowerCase();

export async function voteHall(input: {
  alias_name: string;
  canonical_name: string;
  voter_id: string;
  vote: string;
  programme?: string;
  level?: string;
}) {
  const alias = norm(input.alias_name);
  const canonical = norm(input.canonical_name);
  const yes = String(input.vote).toLowerCase() === "yes";
  if (!alias || !canonical || alias === canonical) {
    throw new DomainError("BAD_NAMES", "alias and canonical must differ and be non-empty.");
  }
  await voterWeight(input.voter_id);
  const sql = getDb();
  const [p] = await sql<{ id: string; status: string }[]>`
    INSERT INTO physi_hall_aliases (alias, canonical, programme, level)
    VALUES (${alias}, ${canonical}, ${input.programme || null}, ${input.level || null})
    ON CONFLICT (lower(alias), lower(canonical), COALESCE(hall_group_key, ''))
    DO UPDATE SET alias = EXCLUDED.alias
    RETURNING id, status`;
  await sql`
    INSERT INTO physi_hall_alias_votes (alias_id, voter_id, vote_value)
    VALUES (${p.id}, ${input.voter_id}, ${yes ? 1 : -1})
    ON CONFLICT (alias_id, voter_id) DO UPDATE SET vote_value = EXCLUDED.vote_value`;
  const rows = await sql<{ v: number; wsum: string }[]>`
    SELECT v.vote_value AS v, SUM(u.vote_weight_cached)::text AS wsum
    FROM physi_hall_alias_votes v JOIN physi_users u ON u.id = v.voter_id
    WHERE v.alias_id = ${p.id} GROUP BY v.vote_value`;
  let yw = 0;
  let nw = 0;
  for (const r of rows) {
    if (Number(r.v) === 1) yw = Number(r.wsum);
    else nw = Number(r.wsum);
  }
  const total = yw + nw;
  let status = p.status;
  if (status === "pending" && yw >= QUORUM && total > 0 && yw / total >= AGREEMENT) {
    await sql`UPDATE physi_hall_aliases SET status = 'resolved', resolved_at = NOW() WHERE id = ${p.id}`;
    status = "resolved";
  }
  return { alias: { id: p.id, alias, canonical, status }, votes: { yes: yw, no: nw } };
}

export async function resolveHall(alias: string) {
  const sql = getDb();
  const rows = await sql<{ canonical: string; status: string }[]>`
    SELECT canonical, status FROM physi_hall_aliases
    WHERE lower(alias) = ${norm(alias)} AND status = 'resolved'
    ORDER BY resolved_at DESC LIMIT 1`;
  if (!rows[0]) return { resolved: false as const };
  return { resolved: true as const, canonical: rows[0].canonical };
}

export async function listHalls(status?: string) {
  const sql = getDb();
  if (status) {
    return await sql`SELECT id, alias, canonical, votes_yes, votes_no, status FROM physi_hall_aliases WHERE status = ${status} ORDER BY created_at DESC LIMIT 100`;
  }
  return await sql`SELECT id, alias, canonical, votes_yes, votes_no, status FROM physi_hall_aliases ORDER BY created_at DESC LIMIT 100`;
}
