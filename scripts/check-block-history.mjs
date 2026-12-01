import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import postgres from "postgres";

const __dirname = dirname(fileURLToPath(import.meta.url));
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("[check-block-history] DATABASE_URL is required.");
  process.exit(1);
}

const sql = postgres(url, { max: 1 });
let code = 0;
try {
  const [result] = await sql`
SELECT
  (SELECT count(*)::int FROM (
     SELECT b.event_id FROM physi_block_txs b
       JOIN physi_rounds r ON r.number=b.round_number
      WHERE r.status <> 'open'
      GROUP BY b.event_id HAVING count(*) > 1
   ) remaining_duplicates) AS remaining_duplicate_events,
  (SELECT count(*)::int FROM (
     SELECT event_id FROM physi_block_txs GROUP BY event_id HAVING count(*) > 1
   ) duplicate_events) AS duplicate_events,
  (SELECT count(*)::int FROM physi_block_txs b
     JOIN physi_rounds r ON r.number=b.round_number
    WHERE r.status='open') AS open_links,
  (SELECT count(*)::int FROM physi_block_txs b
     JOIN physi_events e ON e.id=b.event_id
    WHERE e.status='pending') AS pending_links,
  (SELECT count(*)::int FROM physi_block_txs b
     JOIN physi_rounds r ON r.number=b.round_number
     JOIN physi_events e ON e.id=b.event_id
    WHERE r.status='closed' AND e.status='pending') AS pending_links_closed_rounds,
  (SELECT count(*)::int FROM physi_block_txs) AS total_links`;
  console.log(JSON.stringify(result));
  if (result.remaining_duplicate_events > 0) process.exitCode = 2;
} catch (e) {
  console.error("[check-block-history] query failed:", String(e?.message || e).slice(0, 200));
  process.exitCode = 1;
} finally {
  await sql.end();
}
process.exit(code);
