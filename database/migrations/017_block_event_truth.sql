-- Remove only unvoted open-round mempool placeholders; closed history is immutable.
DELETE FROM physi_block_txs AS b
USING physi_rounds AS r
WHERE b.round_number = r.number AND r.status = 'open';

-- Fail closed on legacy duplicates that would remain after deleting open-round placeholders.
-- Runtime denominator prevents Postgres constant-folding 1/0 on a clean DB.
SELECT 1 / CASE WHEN EXISTS (
  SELECT 1 FROM physi_block_txs GROUP BY event_id HAVING count(*) > 1
) THEN 0 ELSE 1 END AS physi_no_duplicate_block_events;

CREATE UNIQUE INDEX IF NOT EXISTS physi_block_txs_event_uidx
  ON physi_block_txs (event_id);
