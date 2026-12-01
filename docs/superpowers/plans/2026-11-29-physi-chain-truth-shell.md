# PHYSI Chain Truth + Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` or `superpowers:subagent-driven-development` only after the user chooses execution mode. Steps use checkbox syntax for tracking. If executing in a worktree, create it with `superpowers:using-git-worktrees`; never rename the repository or Vercel project.

**Date:** 2026-11-29  
**Source spec:** `docs/superpowers/specs/2026-11-28-physi-merge-design.md`  
**Goal:** First make block closure incapable of manufacturing confirmation, then put the existing PhysiChain engine inside the normal dark PHYSI product with four honest doors.  
**Second plan:** `2026-11-30-physi-live-campus.md`, which depends on this plan being green.  
**Approved publication boundary:** End with a local merged preview. Do not push, deploy, repoint `physicoin.vercel.app`, archive v2, touch OBD, or ask for publication credentials in this plan.

## Architecture and ownership

- Canonical runtime: `physicoin-v3`. Never read from or run migrations against `physicoin`, v2's database, a shared browser session, or the old Solana code.
- `lib/domains/votes.ts` is the only quorum promotion path. `lib/domains/rounds.ts` closes rounds and seals events that are already `verified`.
- `app/api/timetable/route.ts` creates a pending event and mines a separate proof; it never writes `physi_block_txs`.
- `app/api/verify/route.ts` is the only voting write API used by `LiveVote`.
- `database/migrations/017_block_event_truth.sql` owns open-placeholder cleanup and the global unique event-link constraint. `scripts/check-block-history.mjs` is read-only preflight.
- `app/app/layout.tsx`, `components/ui/AppNav.tsx`, `app/layout.tsx`, `app/globals.css`, and `tailwind.config.ts` own the PHYSI shell.
- `components/ui/LiveVote.tsx` owns quorum wording and the **SEALED** moment. It does not claim that a block has already closed.
- `app/app/mining/page.tsx` owns reward presentation; actual accounting remains in `closeRound()`.
- `app/app/board/page.tsx` remains a compatibility page. Do not rebuild it or alter its independent offline caches in this plan.
- Existing `physi_*` authentication, messages, games, admin, schedule, rounds, proof, invite, and transfer behaviour stays reachable and unchanged unless a task explicitly says otherwise.

## Invariants

1. **Voting confirms; mining seals.** Only `castVote()` can change pending to verified by quorum.
2. `closeRound()` reads `status='verified'`, never inserts `pending`, and never changes event status.
3. Only events without any `physi_block_txs` row can enter a block; one event appears in at most one block across all rounds.
4. A block includes only links actually inserted. `tx_count` equals that count. `tx_root` is `sha256(sortedEventIds.join(","))`, or `GENESIS` for zero. Link insertion and the closed round header commit atomically; a failure cannot leave a closed round with a stale transaction header.
5. Pending events survive every close. Empty rounds close contiguously with zero transactions. `closeRound()` serializes concurrent closes with a row lock and makes winner/reward/log/schedule/link/header settlement one transaction, so an error cannot pay or close half a round and then be hidden by an early return.
6. No production preflight means no destructive or constraint-adding migration. Closed history is never silently repaired.
7. Weighted voting remains weighted. Public wording says real yes/no weights and “quorum reached”, never guarantees eight individuals.
8. Winning ticket still receives `1 $PHY`; invited first win still pays `0.5 $PHY`; each balance remains capped at `10,000 $PHY`; XP/streaks/difficulty add no payout.
9. No new service worker, offline event queue, fake account, fake progress, mock data, school identity, seed phrase, password display, or private-key display.
10. `AUTH_SECRET`, `DATABASE_URL`, and v3-only sessions remain unchanged.

## Required environment rebuild

The earlier `/tmp/opencode` contents were wiped. The repository checkout is the only state to rely on.

```bash
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm use v22.23.2
node --version                         # require v22.23.2 or another Node 22.x
export PATH="/usr/lib/postgresql/16/bin:$PATH"
df -h /home/tomoritemitopex /tmp/opencode
npm install                            # ENOSPC: clear ~/.npm/_cacache only; never touch ms-playwright

export PGROOT=/tmp/opencode/physi-merge-pg
export PGDATA="$PGROOT/data"
export PGSOCKET="$PGROOT/socket"
mkdir -p "$PGSOCKET"
initdb -D "$PGDATA" --auth=trust --no-locale
pg_ctl -D "$PGDATA" -o "-p 55432 -k $PGSOCKET -c listen_addresses=127.0.0.1" -l "$PGROOT/postgres.log" start
createdb -h 127.0.0.1 -p 55432 physi_merge_test

export DATABASE_URL='postgresql://127.0.0.1:55432/physi_merge_test'
export PHYSI_TEST_DB=1
export AUTH_SECRET='local-scratch-secret-not-for-production'
npm run migrate
npm run check
```

Use a disposable local build copy under `/tmp/opencode/physi-merge-build` if a second app copy is needed. Never copy `.env.local` containing production `DATABASE_URL`. Never print `DATABASE_URL`, `AUTH_SECRET`, passwords, tokens, keys, or production row contents. The scratch `AUTH_SECRET` above is public test configuration, not a production credential.

---

## Task 1: Baseline the canonical checkout

**Files:** no source changes.

- [ ] **Step 1: Confirm repository and dependency versions.** `git status --short`, `node --version`, `npm --version`, `npm install`, and `ls proof/target/release/physi-proof engine` as applicable. Record unrelated dirty files and leave them untouched.
- [ ] **Step 2: Run `npm run check`.** Require a zero exit and no `MOCK_` finding. Record any baseline failure verbatim before editing.
- [ ] **Step 3: Build the scratch database.** Run the environment commands above and `npm run migrate` twice. The second run must skip migration `017...` only after this plan adds it; before then it only re-applies the existing base schema safely.
- [ ] **Step 4: Run production build on Node 22.** `npm run build` with only scratch `DATABASE_URL`, `AUTH_SECRET`, and required local proof settings. No production secret.
- [ ] **Step 5: Run the existing API suite on a separate disposable database.** Create `physi_api_test`, point the scratch server's `DATABASE_URL` there, migrate it, and leave `physi_merge_test` untouched for exact chain-header assertions. Start `npm run dev -- -p 3111`, wait for `GET /api/health`, then run `bash scripts/api-regress.sh http://127.0.0.1:3111`. Save output `/tmp/opencode/physi-api-baseline.log`; require **29/29**, then stop only the scratch server. Never run this suite against production. Before every exact chain test run, recreate `physi_merge_test` with `dropdb --if-exists` + `createdb` + `npm run migrate`; never run it after the API suite against shared state.
- [ ] **Step 6: Re-read OBD without changing it.** `tail -n 80 /home/tomoritemitopex/obd-miner/obd.log`. Record only process/log status; do not restart, reconfigure, stop, or expose wallet configuration.

---

## Task 2: Add a failing real-database regression before changing engine behaviour

**Files:**
- Create `scripts/chain-truth.test.ts`.
- Modify `package.json`.
- Create `scripts/check-block-history.mjs` later in Task 3; first add static route assertions to `scripts/check.mjs`.

**Step 1: Add one dev-only runner.** Add `"tsx": "^4.19.2"` to `devDependencies`, `"test:chain": "tsx --test scripts/chain-truth.test.ts"`, `"check:blocks": "node scripts/check-block-history.mjs"`. Run `npm install`; no runtime dependency is added.

**Step 2: Add the complete regression.** This test deliberately inserts a ticket row into the scratch database to isolate closure semantics; proof validity is independently checked by `recordProof()` and `scripts/loop-smoke.mjs`. It does not mock SQL, `closeRound`, `castVote`, or chain verification.

```ts
import assert from "node:assert/strict";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import test, { after, before } from "node:test";
import { getDb } from "@/lib/db";
import { GENESIS_ISO, ROUND_SECS, closeRound, verifyChain } from "@/lib/domains/rounds";
import { castVote } from "@/lib/domains/votes";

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
```

The `ticket` inserted in this scratch test is not represented as a valid user submission in the assertions. The separate real proof test below must pass for mining acceptance.

**Step 3: Add the open-placeholder regression.** Append to `scripts/check.mjs`:

```js
const timetableRoute = readFileSync(resolve(root, "app/api/timetable/route.ts"), "utf8");
ok(
  "timetable posting never writes open-round block placeholders",
  !/INSERT\s+INTO\s+physi_block_txs/i.test(timetableRoute),
);
```

**Step 4: Prove failure first.** Before Task 3 edits, recreate a clean `physi_merge_test`, migrate it, run `npm run test:chain`, and run `node scripts/check.mjs`. The pending test must fail because the old code marks it verified and links it; the static check must fail because the route contains an insert. Save logs `/tmp/opencode/physi-chain-red.log`. Do not “fix” the test to match old output. **The red run mutates the event and links it, so immediately destroy and recreate `physi_merge_test` before the first green run.** Repeat this fresh-database reset before every final exact-header acceptance run. Never point the reset commands at any URL except the guarded local `physi_merge_test`.
**Step 5: Commit separately only if the user authorizes it.** Proposed `test: prove pending events cannot be sealed without quorum`. First run failing output is evidence; do not commit a known-red test as a claimed complete stage.

---

## Task 3: Fix block closure and add safe migration `017`

### Step 1: Make `closeRound()` atomic, then replace its event-selection rule

Do not merely swap `pending` for `verified` inside the existing `catch {}`: that can close a round, insert links, and leave a stale header after a later error. Refactor the whole function while preserving its public inputs/outputs and current economic rules.

1. Keep the cheap existing open/status read as an optimization, but inside `sql.begin(async (tx) => ...)` run `SELECT status FROM physi_rounds WHERE number=${n} FOR UPDATE`. Return `null` if another transaction already closed it. The row lock serializes concurrent closes; the inside-transaction check is authoritative.
2. Inside that same transaction, re-read the best ticket and round parameters after locking. Use `tx`, not the global `sql`, for **every** close-time read/write: winner balance, invite reward, mining log, ghost chain, previous ticket lookup, event links, round header, schedule version, and pending-swap consumption. No nontransactional write may remain between the start and commit.
3. Preserve existing retarget arithmetic, lowest-ticket/earliest-tie rule, `1`/`0.5` rewards, wallet cap, previous-ticket chain, empty-round chain carry-forward, schedule-version contents, and pending-swap semantics. Do not change the schedule algorithm or voting weights.
4. On the supported fully migrated schema, remove the close-time `catch {}` blocks. A failed statement aborts and rolls back the transaction and propagates the error; it must not be converted into a successful-looking closed round. Missing migrations fail loudly and are fixed through migration, not swallowed.
5. For the ticketed branch, replace pending selection with the following selection and actual-insert accounting, using `tx`:

```ts
const confirmed = await tx<{ id: string }[]>`
  SELECT e.id::text FROM physi_events e
  WHERE e.status = 'verified'
    AND NOT EXISTS (
      SELECT 1 FROM physi_block_txs existing WHERE existing.event_id = e.id
    )
  ORDER BY e.created_at ASC, e.id ASC
  LIMIT 12`;
const included: string[] = [];
for (const event of confirmed) {
  const inserted = await tx<{ id: string }[]>`
    INSERT INTO physi_block_txs (round_number, event_id)
    VALUES (${n}, ${event.id})
    ON CONFLICT DO NOTHING
    RETURNING event_id::text AS id`;
  if (inserted[0]) included.push(inserted[0].id);
}
included.sort();
const txCount = included.length;
const txRoot = txCount
  ? createHash("sha256").update(included.join(",")).digest("hex")
  : "GENESIS";
```

6. Never update `physi_events.status` in `closeRound()`. Pending events remain pending and unlinked; already-linked verified events are skipped; only successfully returned insert IDs contribute to root/count.
7. Compute inclusion **before** the ticketed round's single header update. That one `UPDATE physi_rounds` sets `status`, winner fields, `prev_hash`, `closed_at`, `tx_root`, and `tx_count` together. The links and header therefore commit or roll back together. Empty/no-proof closure likewise sets status/header in one statement inside a transaction.
8. Return the existing result shape from the transaction. Call `ensureRound(n+1, nextOrder, nextThreshold)` only after commit, using the global connection; do not accidentally execute it outside the transaction while the transaction is still open. If next-round creation fails, surface the error; current-round reads still settle through existing behaviour.
9. Add a concurrent-close regression: two `Promise.allSettled([closeRound(n), closeRound(n)])` calls produce exactly one winner receipt/reward/log/schedule version/link set, one closed header, and a valid chain. Add a forced-failure regression on scratch only (for example a temporary failing schedule insert constraint/trigger) proving zero balance increase, zero mining/ghost logs, zero links, and the round remains open after rejection; remove the fixture trigger afterward by recreating the scratch database. These are required because the happy path cannot prove atomicity.

### Step 2: Remove placeholder insertion

Delete `app/api/timetable/route.ts` lines 71–78, the block beginning `// Link event to round for verifiability`. Keep posting and mining separate. Posting a pending event must not affect `physi_block_txs`.

### Step 3: Read-only preflight `scripts/check-block-history.mjs`

Use the `postgres` package, require `DATABASE_URL`, `max:1`, always `await sql.end()`, print no rows, URL, secrets, or event contents. Exit nonzero on query failure. Output only JSON counts:

```js
const [result] = await sql`
SELECT
  (SELECT count(*)::int FROM (
     SELECT event_id FROM physi_block_txs
     GROUP BY event_id HAVING count(*) > 1
   ) duplicate_events) AS duplicate_events,
  (SELECT count(*)::int FROM (
     SELECT b.event_id FROM physi_block_txs b
       JOIN physi_rounds r ON r.number=b.round_number
      WHERE r.status <> 'open'
      GROUP BY b.event_id HAVING count(*) > 1
   ) remaining_duplicates) AS remaining_duplicate_events,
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
```

**Semantics:** `open_links` and `pending_links` are reports, not production blockers for migration `017`, because the migration removes only open links. `duplicate_events` includes open+closed pairs for diagnosis. `remaining_duplicate_events` counts only duplicates that would survive deleting open-round placeholders and is the production gate. Unknown legacy duplicates among closed rounds are a hard stop. Never choose a survivor, rewrite a closed round, or recompute old `tx_root` automatically. `pending_links_closed_rounds` must also be reviewed against legacy history; do not silently rewrite it. Production preflight requires explicit read-only access; local refused `localhost:5433` is not a substitute.

### Step 4: Migration `database/migrations/017_block_event_truth.sql`

```sql
-- Remove only unvoted open-round mempool placeholders; closed history is immutable.
DELETE FROM physi_block_txs AS b
USING physi_rounds AS r
WHERE b.round_number = r.number AND r.status = 'open';

-- Fail closed on legacy duplicates; never silently choose a survivor.
-- The denominator is data-dependent, so Postgres cannot constant-fold 1/0 on a clean DB.
SELECT 1 / CASE WHEN EXISTS (
  SELECT 1 FROM physi_block_txs GROUP BY event_id HAVING count(*) > 1
) THEN 0 ELSE 1 END AS physi_no_duplicate_block_events;

CREATE UNIQUE INDEX IF NOT EXISTS physi_block_txs_event_uidx
  ON physi_block_txs (event_id);
```

Ordering matters. Delete open placeholders first so a legacy open duplicate cannot cause an unnecessary failure; retain every closed row. The runtime `1 / CASE...` guard deliberately aborts only when remaining duplicates exist; the unique index is a second independent guard. The project's naive migration splitter cannot run `DO $$ ... $$` blocks, so no `DO`, function, or procedure is used.

**Make each append-only migration atomic in `scripts/migrate.mjs` before testing `017`.** Within the existing sorted migration loop, execute all statements for one file plus its `INSERT INTO physi_migrations(name)` in one `sql.begin(async tx => ...)` using `tx.unsafe`/`tx` throughout. Preserve ordered files, already-applied skips, fail-fast logging, and “already exists” tolerance. Do not wrap all files in one long transaction. On any failure roll back that file's delete/guard/index/tracking row, set nonzero, and stop; never record a partially applied migration. Base-schema statements retain their current sequential behaviour in this task. Add a runner test proving the open-link `DELETE` rolls back when the duplicate guard fails.

### Step 5: Migration tests on disposable databases

- Baseline scratch database has `physi_block_txs`, rounds, and events; apply `npm run migrate` once. Run `npm run check:blocks`.
- Insert one `open` link to a pending event, apply migration `017` once on a reset scratch database, assert the open link is gone. Do not reset production.
- Capture all closed `physi_block_txs`, `physi_rounds`, and `physi_events` rows before and after; require byte-for-byte equivalence in `pg_dump` output. Assert no closed row is deleted or relinked.
- On another reset scratch database, insert the same event in two closed rounds, remove its `017` `physi_migrations` record, run `npm run migrate`, require nonzero, require no `physi_block_txs_event_uidx`, and require both closed rows unchanged.
- Run migration twice; second run succeeds, preserves data, and creates no duplicate index.
- Test open+closed duplication: only the open row is removed; the closed row remains.
- Fresh database test runs base schema then all migrations `001..017`, then `npm run test:chain`.
- **Production gate:** require explicit read-only preflight output `duplicate_events:0` **after** removing hypothetical open placeholders; do not infer this from local. Closed pending links require human review. If production access is unavailable, leave this gate blocked; do not deploy migration. Known current blocked local `localhost:5433` is not production evidence.
- **Commit only after user authorization.** Proposed `fix: require quorum before events enter blocks`; include migration and read-only preflight. No commit implies production approval.

### Step 6: Verify truth fix

```bash
npm run test:chain
node scripts/check.mjs
npm run check:blocks
npm run migrate
npm run test:chain
```

Require exactly one link per event, pending survival, `tx_count/root`, zero-transaction rounds, `verifyChain(500).valid===true`, and unchanged existing **29/29** suite. Run a real proof test in Task 8; a synthetic ticket alone is not product proof.

---

## Task 4: Correct quorum language and remove unsupported progress

**Files:** `components/ui/LiveVote.tsx`, `components/live/LiveChain.tsx`, `app/app/page.tsx`, `app/app/schedule/page.tsx`, `app/page.tsx`, `app/app/board/page.tsx`, `app/app/mining/page.tsx`, `app/app/game/page.tsx`, `app/join/page.tsx`, `app/app/roadmap/*`, `components/road/*`.

- Replace “eight classmates”, “the eighth yes”, `required classmates`, “8 classmates each”, and any assertion of eight individuals with “weighted quorum”, “quorum reached”, `yes weight`, `required weight`, and the actual `yes`/`no`/`required` values. Do not change voting algorithms, weights, `required_points`, or database schema in this task.
- Keep the `SEALED` heading only for a vote response where `j.promoted === true`. Never fire it on initial `verified`, on a cached state, on a failed vote, or on mining.
- Body: “Quorum reached. This change is confirmed and can enter a later mined block.” Explain that confirmation and block inclusion are separate.
- Remove claims “sealed into the chain” from `LiveVote` pending/done copy. Pending: `N $PHY remaining weight for quorum`; done: `✓ confirmed · awaiting block or already in a verified block`. If `block_round` is available in Plan 2, show actual `Included in block #N`.
- Correct currently misleading non-sealed `/app/timetable` link targets to `/app/schedule`, and `/app/board` in `LiveVote` to `/app` in Plan 2. `/app/timetable` itself must redirect in Task 5.
- Replace `/api/timetable` “mining in background” response text in `components/road/QuizPost.tsx` and `components/road/RoadClient.tsx` with posting and ticket outcomes based on returned `mining`. No separate invisible second `POST /api/mining` after posting. In Plan 1, preserve existing posting mechanics except removing duplicate ticket submission; complete offline removal in Plan 2.
- Preserve real `score`, `difficulty`, `lattice_order`, `round`, `ends_in_secs`, `leader`, ticket, previous hash, `tx_count`, and round reward displays. Do not invent progress percentages from them unless calculation and source are disclosed.
- **Signed-out action state:** link `/join`, then return to the intended `/app#vote`, `/app#post`, or `/app/roadmap`; `/app/profile` only for unlock/reconnect. Invalid/expired session maps to `NO_TOKEN`/`BAD_TOKEN`/`REVOKED`, offers reconnect, and never silently downgrades a write to anonymous.

### Mining reward truth

Rewrite `app/app/mining/page.tsx`; remove `xpFrom`, `level`, `xpBonus`, `streakBonus`, `barBonus`, `variableBonus`, `totalPreview`, unsupported “Protected/never wipes”, XP, League, shield, and payout promises. Remove XP/streak calculations even where no payout uses them. Keep `accepted_proofs`, `total_rewards`, `rounds_won`, and `best_score` only as factual receipts. Replace synthesized sound with silence; no sound asset or claimed sound effect.

Visible reward copy must say exactly:

> If your ticket is lowest and reward eligibility is met, this round pays **1 $PHY** to your handle. Wallet balance is capped at **10,000 $PHY**; a capped wallet does not receive additional balance. If you were invited, your inviter receives a separate **0.5 $PHY first-win reward** when actually paid. No XP, streak, difficulty, bar, or session bonus changes payout. Submitting a ticket does not mean you won.

Clarify `WEBSITE_GRIND_NONCES` is **64**; remove the “25/round wallet cap” payout inference while keeping `MAX_ROUND_SUBMITS=25`. Do not alter actual caps.

Apply the same no-XP/no-streak/no-difficulty correction to `app/app/board/page.tsx`, `app/page.tsx`, `app/live/*`, and `components/live/LiveChain.tsx`. Remove claims “nobody can switch it off”, “no admin key”, guaranteed market value, public government adoption, naira backing, cash-out, or token sale. `$PHY` is experimental campus credit, not official school communication. Keep explicit **not official university communication**.

---

## Task 5: Establish PHYSI identity, dark shell, route compatibility, and Terms

### Public naming and metadata

- Replace student-facing `PHYSICOIN`, `PhysiCoin`, `PhysiChain`, and `v3` with **PHYSI**. Use `PhysiChain` only in `README`, `NODE_GUIDE`, architecture comments, and `/terms` technical section.
- `app/layout.tsx`: metadata title `PHYSI — your campus, confirmed together`; honest advisory description; `metadataBase` `https://physicoin.vercel.app`; no v3 address; Open Graph matching PHYSI; `viewport.themeColor='#05070a'`.
- Preserve repository/folder/Vercel name `physicoin-v3` for now. No v2 merge or rename.
- `app/app/layout.tsx`: dark shell, `PHYSI`, footer `PHYSI · advisory, not official university communication`, `/terms`, no school name. Keep all secondary routes under this layout.
- `app/live/page.tsx` metadata `PHYSI — live PhysiChain`; `components/live/LiveChain.tsx` uses PHYSI, `$PHY`, honest public read-only wording. `/live` remains focused and does not render campus scenery.
- `app/join` remains public **Create a handle**. Current authentication requires a password of 8–128 characters and one-time enrollment; never promise “no password”. Handle remains pseudonymous but public chain activity is not anonymity. Keep `$PHY` honesty short.
- Preserve profile fields, `AUTH_SECRET` sessions, `physi_profile` UI cache, authoritative `physi_users`, `physi_session`, validation, invites, messages, and no fake accounts. Only read safe display fields from local storage; credentials never go in profile cache.

### Four-door navigation

Rewrite `components/ui/AppNav.tsx` with one shared constant:

```ts
const TABS = [
  { href: "/app/roadmap", label: "Road", icon: "road" },
  { href: "/app", label: "Feed", icon: "feed" },
  { href: "/app/mining", label: "Mine", icon: "mine" },
  { href: "/app/profile", label: "Profile", icon: "profile" },
] as const;
```

Render the same four items in desktop header and mobile bottom nav, **exact-match active only** (`pathname === href`, so Feed is not lit on `/app/roadmap`), add `aria-current="page"` to the active `Link`, add a visible focus ring (verify globals.css `:focus-visible` contrast against active/inactive states), add explicit `min-w-[44px] min-h-[44px]` on each target, keep the safe-area bottom spacer, and no horizontal overflow at 390×844 / 1440×1000. The header currently duplicates Profile (tab line 58 plus wallet link lines 137–144): keep the wallet chip **inside** the Profile tab or remove the duplicate tab entry. `/app/timetable` alias must not add a fifth item.

**Accessibility names:** logo `aria-label="PHYSI home"`; tabs Road, Feed, Mine, Profile; post controls name the object; vote buttons visible `Yes`/`No` words with context in a labelled group (`aria-label` must not say "classmates agreed" when weights are weighted); status uses `role=status`/`aria-live=polite`, errors `role=alert`; close `Close`; reconnect `Reconnect` (does not exist today — add where session recovery is offered); no unnamed icon-only button. Keep a static reduced-motion state and keyboard access independent of animation. Render-measure 44px touch targets and horizontal overflow at 390×844 phone and 1440×1000 desktop; verify focus-visible outline contrast against active `bg-lime` / inactive states.

### Route compatibility

- Create `app/app/timetable/page.tsx`: `redirect("/app")`, no data access. (The directory does not exist yet — create it.)
- Create `app/terms/page.tsx`: static Terms page with static metadata, no DB requirement so Terms stays available during database failure. (Does not exist yet; linked from `app/app/layout.tsx` and `app/page.tsx`, so it currently 404s.)
- Keep `/app/schedule`, `/app/board`, `/app/rounds`, `/app/messages`, `/app/game`, `/app/admin`, `/app/admin/creator`, `/app/admin/telemetry`, `/app/profile`, `/join`, `/live`, and all `/api/*` routes. No route renames.
- `/app` remains `/app` Feed, not Board; `/app/roadmap` remains Road; `/app/mining` remains Mine.
- Landing doors remain Road `/app/roadmap`, Mine `/app/mining`, Timetable `/app/schedule`, **and Chain `/app/rounds`** — the Chain door card is missing today; add it. Keep the `/live` CTA on landing as-is. Landing doors are separate from AppNav’s four doors.
- Secondary reachability: messages already reachable from Profile. **Profile owns explicit click-through entries to `/app/game` and `/app/admin`** (direct URL only today). Do not add game/admin to the four-door AppNav.

### Current-behaviour Terms content

Write concise sections for:

1. advisory, unofficial campus use; no emergency or school-official role; no school-name exposure; no guaranteed timetable accuracy; poster responsible for accurate input;
2. handle/pseudonym rules, required authenticated v3 session and password enrollment, revocable/sign-out session behaviour, local UI cache not authority, no guaranteed anonymity;
3. pending vs weighted-quorum confirmed vs actually included in a block; one event at most once; mining seal is not factual verification of real-world truth; empty blocks; no silent edit claim;
4. real `1 $PHY` round reward, separate `0.5 $PHY` first-win inviter reward when actually paid, `10,000 $PHY` cap, no XP/streak/difficulty bonuses;
5. existing transfer behaviour accurately read from `app/api/wallet/send/route.ts` and `lib/domains/transfers.ts`: only if implemented, authenticated sender, recipient handle, validation, server-side balance checks, no cash-out; include cap/nonnegative and transaction evidence behaviour actually present. Transfers burn 2% (min 0.01) and credit net amount; recipient balances are capped at 10,000 $PHY.
6. `$PHY` experimental campus credit, no naira/fiat backing, no guaranteed market value, no trading/cash-out/token sale, no promise of public or government adoption, no external reward guarantee;
7. `$PHY` records need not imply legal property; no investment advice; no sale implementation;
8. no unsupported deletion promise. Say data persistence/backups are operational, removal/deletion rights depend on implemented functionality and applicable policy; users should not assume a “delete everything” guarantee. Only document account/session removal controls that actually exist.
9. PhysiChain technical boundary: canonical v3 DB, no v2 data migration, no service worker/offline event queue in this merge, live data can fail, no fabricated fallback, no independent public consensus claim;
10. contact/support uses an existing real support channel only; otherwise say report through current product support, no invented email.

Read `app/api/transfer`, `app/app/profile`, `app/app/messages`, `app/app/game`, and `app/app/admin` before writing reward/transfer/deletion/admin paragraphs. Do not claim admin capabilities that do not exist. Legal completeness is not claimed.

### Dark visual system

- Preserve existing fonts and original PHYSI layout; no school logo/name, v2 copy, Candy Crush assets, or paper-theme hybrid.
- Tokens: page `#05070a`, surfaces `#0b1118`/`#101923`, elevated `#172330`, border `#2b4050`, text `#edf7f6`, muted `#a9bbc4`, cyan `#55d6ff`, lime `#b8f345`, amber `#ffc857`, red `#ff6b57`, focus cyan. Keep contrast independent of opacity; pending is not muted into illegibility.
- Calm rounded panels, layered depth, responsive type, 44px controls, readable 15px+ body, no mixing brutalist white cards with dark panels. Existing legacy aliases (`paper`, `paper-2`, `ink`, `lime`, `coral`, `blue`, `yellow`, `green`, `brick`, `sky`, `accent`, `forest`) map to the dark semantic palette so untouched secondary routes do not revert.
- `globals.css`: dark base; compatible `.brutal-card`, `.slip`, `.console`, `.brutal-btn`, `.brutal-input`, `.brutal-tag`, `.brutal-sticker`, `.brutal-marquee`; preserve `.seal-pop`, `.mine-bounce`, `.road-*`, `.undefined`, and legacy font variables. Correct `input:focus` removing `outline:none`. Reduced motion disables ambient/camera/marquee/pulse animations and smooth scrolling while preserving immediate state changes.
- `tailwind.config.ts`: map aliases to same tokens; use rounded calm defaults without breaking explicit `rounded-*`. No shadows that assume white background. Keep font `display`, `ui`, `mono`.
- CSS must not globally force `bg-white`, `bg-paper`, or text colours to transparent. For full-screen restyle completeness, audit and migrate raw Tailwind light surfaces in primary routes; secondary routes rely on semantic compatibility classes. Never sacrifice contrast.
- **Every app screen inventory** (`app/**/page.tsx`, `app/app/layout.tsx`, `app/app/roadmap`, components used by them): `app/page`, `app/join`, `app/terms`, `app/live`, `app/app/page`, `app/app/layout`, `app/app/schedule`, `app/app/messages`, `app/app/admin`, `app/app/admin/creator`, `app/app/admin/telemetry`, `app/app/board`, `app/app/profile`, `app/app/game`, `app/app/rounds`, `app/app/mining`, `app/app/roadmap`, plus Road `CampusCanvas`, `RoadStatic`, `RoadClient`, `QuizPost`, `LiveVote`, `Countdown`, `AppNav`, `LiveChain`, mining, profile, board, game, and admin components. Record each as `styled`, `compatible`, or `focused-exception`. No unreviewed light page.
- Primary landing, Join, Feed, Road, Mine, Profile, Terms, Timetable, Chain are `styled`; `/live` is `focused-exception`; existing admin/game/messages use shared tokens and are at least `compatible`. Final inventory belongs in `docs/PHYSI-DESIGN-SYSTEM.md`.
- **SEALED** remains, now dark/cyan/lime, `role=status`, reduced-motion safe. **Empty**, **pending**, **confirmed**, **error**, **signed-out**, **offline/retry** states have explicit accessible text; empty is not animation; offline has no fabricated cache.
- **Commit only after user authorization.** Proposed `feat: establish PHYSI dark shell and four-door navigation`.

---

## Task 6: Document canonical architecture and truthful operation

**Create `README.md`.** Cover PHYSI name, PhysiChain engine name, canonical `physicoin-v3`, no v2 runtime/data/auth/adapters, no Solana, prerequisites Node 22, `npm install`, `DATABASE_URL`, `AUTH_SECRET`, scratch DB setup, migrate once plus idempotent reruns, build/dev/test, local ports, no production `.env` copying, schema source `database/schema.sql`, append-only ordered `database/migrations`, **never run v2 migrations against v3**, migration `017` production preflight and closed-history stop, no service worker/offline queue, `$PHY` status, advisory status, OBD untouched, preview/publication gates. Do not claim missing `README` still exists.

**Correct `NODE_GUIDE.md`.** Production reference becomes `https://physicoin.vercel.app`; engine references use PhysiChain without student-facing `v3`; `lib/config.ts` reference removed if no such file; required proof prefix `v3-round:` may remain because it is an API wire-format identifier, not branding. Replace stale `POST /api/auth/session {user_id}` with current flow:

```http
POST /api/profile
POST /api/auth/session {"user_id":"...","password":"...","enroll":true}   # once, only no password
POST /api/auth/session {"user_id":"...","password":"..."}                 # subsequent login
POST /api/mining ... Authorization: Bearer <token>                        # own wallet only
```

Send token both according to existing API support; never print a real token. `AUTH_SECRET` required server-side. `DATABASE_URL` required. `SERVER_URL`, `PROOF_BIN`, Telegram values are only what code actually uses. Remove “No passwords yet”, “wallet sessions are open”, “Rewards/round length/bars are practice values and will change”, “near-flawless grids close early”, `password` omission, “lowest grid score wins”, and claims not backed by current code. Rule is **lowest ticket wins**, `1 $PHY`, `0.5 $PHY`, `10,000 $PHY`, weighted voting, mining does not verify timetable truth, current reward wording. Preserve exact proof recomputation, salt, round, order, v1, fixed-climb, duplicate, stale-round, rate-limit, tie behaviour; only actual `ROUND_SECS=120`. Empty rounds, confirmed inclusion, no event duplication. `physi-pending-swaps` schedule hints are distinct from timetable verification and block transactions; do not conflate them.

**Correct `.env.example`.** `DATABASE_URL` required; `AUTH_SECRET` required for any authenticated/session flow (not “optional”); no secrets in committed files; `SERVER_URL`, `PROOF_BIN`, optional Telegram variables accurately; no v2-only variables; no `NEXT_PUBLIC_THEME` claim; no nonexistent `REDIS`, Solana, or service-worker configuration.

**Update agent guidance.** Keep standing Chief of Staff/Red Teamer instructions. Correct root `AGENTS.md` active project `physicoin-v3`, old v2 reference-only path, Node 22, Node test runner, canonical `database/schema.sql`, `database/migrations`, `scripts/migrate.mjs`, `lib/db.ts`, real dark `app/globals.css`, actual fonts, no v2 adapter registry/`ensure*`/`sql`/service-worker/schema names. Leave old Solana root untouched. Add `physicoin-v3/AGENTS.md` project-specific concise instructions; root `AGENTS.md` points to it. Do not add a v3 `AGENTS.md` that reintroduces v2 behaviour. OBD path remains outside this repo and must not be modified.

**Create `docs/PHYSI-DESIGN-SYSTEM.md`.** Record original asset provenance, color/type/spacing, all-screen inventory, SSR/reduced-motion/static fallbacks, Africa/Lagos time, no invented counts, no school identity, screen inspection evidence location `/tmp/opencode/physi-visual`. This document does not imply the cinematic campus itself is finished in Plan 1; reference completion after Plan 2 verification.

---

## Task 7: Fix and extend the real full-loop test

**File:** `scripts/loop-smoke.mjs`, existing **29-case** `scripts/api-regress.sh` unchanged.

- Use random local test handle `smoke_<hex>`, no hard-coded user/password output.
- Generate random test password; `POST /api/profile`, `POST /api/auth/session enroll:true`, require token.
- Use `Authorization: Bearer`, current `buildChallenge` semantics (`<round>:<wallet>:<salt>` or `v3-round:` prefix), real `mine-lottery`, fresh salt, actual `PROOF_VERSION` returned, `version`, `ticket_hex`, no fabricated score/ticket.
- On `PROOF_BUDGET_EXHAUSTED`, make another fresh attempt; never insert proof SQL or reduce difficulty in app.
- Wait for natural round closure; no test-only `closeRound`, no manipulated time, no test clock. Read `/api/mining?round=current`; then authenticated `GET /api/mining?user_id=...`.
- Require new handle eventually appears in `/api/rounds?view=...` public record or `/live` if no win due lottery; on an isolated one-miner scratch chain require win. `scripts/loop-smoke` existing honorable-outbid behaviour on shared local test DB can remain explicit, but isolated acceptance must prove a win.
- Check `/api/rounds?view=chain&limit=500` `valid===true`; no unvoted event created.
- No fake production writes. Existing local `api-regress` uses its documented disposable DB only.
- Update comments in `lib/domains/rounds.ts`, `app/api/timetable/route.ts`, `app/app/mining`, `app/app/board`, `app/page`, and `app/live` to current reward/auth/quorum truth. No behaviour changes hidden in comments.
- **Commit only after user authorization.** Proposed `docs: document PhysiChain operation and truthful rewards` plus separate `test: restore authenticated full-loop smoke`.

---

## Task 8: Plan 1 verification gates

Run on Node 22 with scratch DB. Every command's actual output is evidence; a green earlier build does not excuse a later red test.

```bash
npm run check
npm run test:chain
npm run check:blocks
node scripts/migrate.mjs
npm run test:chain
node scripts/check.mjs
node scripts/migrate.mjs
npm run test:api -- http://127.0.0.1:3111       # equivalently bash scripts/api-regress.sh ...
node scripts/loop-smoke.mjs                       # scratch server + isolated one-miner DB
npm run build
```

- Existing API suite remains **29/29**, plus chain cases separate. If updated total is reported, list all additions; never count skipped tests as passes.
- Source honesty scan: `grep -R -n -E 'MOCK_|92% confidence|decays in 18m|\+10 XP|XP Lv|streakBonus|variableBonus|totalPreview|eight classmates|eight individuals|8 classmates|8 mates|8 YES|green tick|No passwords yet|wallet sessions are open|nobody can switch it off' app components lib scripts docs NODE_GUIDE.md .env.example`. Intended “remove XP” docs are distinguished from rendered claims; no finding in `app`, `components`, `lib`, or current miner protocol.
- School scan in `app`, `components`, `lib`, README, NODE_GUIDE, `.env.example`, Terms; no actual school name or school-derived institution identity.
- `git diff --check`, TypeScript `npx tsc --noEmit`, and production build pass. No `*.tsx` route ownership duplication.
- Product journey on local preview: fresh handle + real session; post; real vote; real ticket; natural close; public record; `/app/timetable` redirect; all four nav items; Join; Terms; `/live`; `/app/schedule`; `/app/rounds`; `/app/board`; `/app/messages`; `/app/game`; `/app/admin`; `/app/admin/creator`; `/app/admin/telemetry`; `/app/profile`; existing secondary game/admin paths. No response may silently substitute sample data.
- Empty/pending/confirmed/error/signed-out states inspected. `/api/rounds?view=chain&limit=500` on scratch returns `valid:true`. `/api/timetable` posting creates no open block link. No unvoted event gets a green tick.
- Phone `390x844`, desktop `1440x1000`, reduced-motion, keyboard, readable contrast, no horizontal scroll, no unnamed controls. Isolated Playwright lives under `/tmp/opencode`, set `PLAYWRIGHT_BROWSERS_PATH=/tmp/opencode/physi-playwright-browsers`, never modify `ms-playwright`. Primary Plan 1 shell inspection is followed by exhaustive visual acceptance after Plan 2.
- Re-read `/home/tomoritemitopex/obd-miner/obd.log` after build/tests; require a fresh accepted share relative to pre-build state where the log format supports it; never stop or restart OBD. Verus is not touched.
- Require `git diff` review showing no changes under old `physicoin/`, root Solana `app/lib`, v2 auth/adapters, v2 DB, or OBD. No `.env`, production token, `node_modules`, `.next`, `pg_dump`, or screenshot secrets committed.

## Handoff to Plan 2

Stop with a green, uncommitted-or-authorized-committed working tree and exact outputs. Do not start Plan 2 until chain tests, 29/29, real proof, build, honesty scan, and PHYSI shell checks are green. Do not publish Plan 1 separately. Only the user can authorize each commit and later publication; choosing subagent-driven vs native execution does not grant either.
