import assert from "node:assert/strict";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import test, { after, before } from "node:test";
import { getDb } from "../src/lib/server/db";
import { GENESIS_ISO, ROUND_SECS, closeRound, verifyChain } from "../src/lib/server/domains/rounds";
import { castVote } from "../src/lib/server/domains/votes";

const dbUrl = new URL(process.env.DATABASE_URL ?? "http://invalid");
if (
  process.env.PHYSI_TEST_DB !== "1" ||
  !["localhost", "127.0.0.1", "::1"].includes(dbUrl.hostname) ||
  dbUrl.pathname !== "/physi_merge_test"
) {
  throw new Error("chain regression requires PHYSI_TEST_DB=1 and scratch database physi_merge_test");
}

const sql = getDb();
let miner = "";
let voter = "";

async function addUser(prefix: string) {
  const id = randomUUID();
  const nickname = `${prefix}_${randomBytes(4).toString("hex")}`;
  await sql`
    INSERT INTO physi_users (id, full_name, nickname, programme, level, password_hash)
    VALUES (${id}, ${nickname}, ${nickname}, 'PHYS', '100L', 'scratch-not-used')`;
  return id;
}

before(async () => {
  miner = await addUser("miner");
  voter = await addUser("voter");
});

after(async () => {
  await sql.end();
});

async function addEvent(status = "pending", required = 1) {
  const id = randomUUID();
  const title = `chain-truth-${randomUUID()}`;
  await sql`
    INSERT INTO physi_events
      (id, title, venue, event_date, event_time, scope_type, status, required_points, created_by)
    VALUES
      (${id}, ${title}, 'Test hall', '2027-01-01', '09:00', 'general', ${status}, ${required}, ${miner})`;
  return id;
}

async function ticketedRound() {
  const [tip] = await sql<{ number: number | null; status: string | null }[]>`
    SELECT number, status FROM physi_rounds ORDER BY number DESC LIMIT 1`;
  const n = tip?.status === "open" ? tip.number! : (tip?.number ?? 0) + 1;
  const starts = new Date(Date.parse(GENESIS_ISO) + n * ROUND_SECS * 1000);
  const ends = new Date(starts.getTime() + ROUND_SECS * 1000);
  await sql`
    INSERT INTO physi_rounds (number, starts_at, ends_at)
    VALUES (${n}, ${starts.toISOString()}, ${ends.toISOString()})
    ON CONFLICT (number) DO NOTHING`;
  const ticket = randomBytes(32).toString("hex");
  await sql`
    INSERT INTO physi_round_proofs
      (round_number, user_id, nonce, score, grid, salt, ticket_hex, version)
    VALUES (${n}, ${miner}, 1, 0, ${Buffer.from([0])}, 'scratch', ${ticket}, 1)`;
  return n;
}

async function openRound() {
  const [tip] = await sql<{ number: number | null; status: string | null }[]>`
    SELECT number, status FROM physi_rounds ORDER BY number DESC LIMIT 1`;
  const n = tip?.status === "open" ? tip.number! : (tip?.number ?? 0) + 1;
  const starts = new Date(Date.parse(GENESIS_ISO) + n * ROUND_SECS * 1000);
  await sql`
    INSERT INTO physi_rounds (number, starts_at, ends_at)
    VALUES (${n}, ${starts.toISOString()}, ${new Date(starts.getTime() + ROUND_SECS * 1000).toISOString()})
    ON CONFLICT (number) DO NOTHING`;
  return n;
}

test("block closure cannot manufacture confirmation or duplicate inclusion", async (t) => {
  let pending = "";

  await t.test("unvoted pending event survives a real ticketed close", async () => {
    pending = await addEvent();
    const n = await ticketedRound();
    await closeRound(n);
    const [event] = await sql`SELECT status FROM physi_events WHERE id = ${pending}`;
    const links = await sql`SELECT * FROM physi_block_txs WHERE event_id = ${pending}`;
    const [round] = await sql`SELECT tx_count FROM physi_rounds WHERE number = ${n}`;
    assert.equal(event.status, "pending");
    assert.equal(links.length, 0);
    assert.equal(round.tx_count, 0);
  });

  await t.test("actual quorum promotion is sealed once with matching root", async () => {
    const event = await addEvent("pending", 1);
    const { tally } = await castVote({ verifier_id: voter, event_id: event, vote: "YES" });
    assert.equal(tally.promoted, true);
    const n = await ticketedRound();
    await closeRound(n);
    const included = await sql<{ round_number: number; event_id: string }[]>`
      SELECT round_number, event_id::text FROM physi_block_txs WHERE event_id = ${event}`;
    const [round] = await sql`SELECT tx_count, tx_root FROM physi_rounds WHERE number = ${n}`;
    assert.equal(included.length, 1);
    assert.equal(included[0].round_number, n);
    assert.equal(round.tx_count, 1);
    assert.equal(round.tx_root, createHash("sha256").update(event).digest("hex"));

    const next = await ticketedRound();
    await closeRound(next);
    const [nextRound] = await sql`SELECT tx_count FROM physi_rounds WHERE number = ${next}`;
    const total = await sql`SELECT * FROM physi_block_txs WHERE event_id = ${event}`;
    assert.equal(nextRound.tx_count, 0);
    assert.equal(total.length, 1);
    assert.equal((await sql`SELECT status FROM physi_events WHERE id = ${pending}`)[0].status, "pending");
  });

  await t.test("empty round closes with zero transactions", async () => {
    const n = await openRound();
    await closeRound(n);
    const [round] = await sql`SELECT status, tx_count, tx_root FROM physi_rounds WHERE number = ${n}`;
    assert.deepEqual(round, { status: "closed", tx_count: 0, tx_root: "GENESIS" });
  });

  await t.test("chain is contiguous and valid", async () => {
    assert.deepEqual(await verifyChain(500).then((x) => ({ valid: x.valid })), { valid: true });
    const rounds = await sql<{ number: number; status: string }[]>`
      SELECT number, status FROM physi_rounds WHERE status = 'closed' ORDER BY number`;
    assert.equal(rounds[0].number, 1);
    rounds.forEach((round, index) => assert.equal(round.number, rounds[0].number + index));
  });
});
