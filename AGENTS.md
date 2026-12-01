# physicoin-v3 — project agent instructions

Canonical v3 build of PHYSI. Engine: PhysiChain. Public: `https://physicoin.vercel.app`. See root `AGENTS.md` for the standing Chief of Staff / Red Teamer behaviour.

## Scope boundaries (hard)

- **Canonical runtime: `physicoin-v3` only.** Never read from or run migrations against `physicoin` (v2), v2's database, or the old Solana code. Leave the old Solana root untouched.
- **No v2 merge.** No v2 adapter registry, no `ensure*`/`ensureAllTables`/`sql` singleton, no `lib/data.ts` in-process dispatch, no v2 schema names (`schema.physi.sql`), no service worker.
- **OBD path** (`/home/tomoritemitopex/obd-miner`) and Verus home-rig are outside this repo and must not be modified.
- **No secrets:** never print or commit `DATABASE_URL`, `AUTH_SECRET`, passwords, tokens, or keys. `.env.local` is never committed.

## Four doors

Road (`/app/roadmap`), Feed (`/app`), Mine (`/app/mining`), Profile (`/app/profile`). `AppNav` is the single source of tab truth; exact-match active, 44px touch targets, `aria-current="page"`. Do not add a fifth door.

## Truth invariants

- Voting confirms; mining seals. `castVote()` (weighted quorum: `COALESCE(vote_weight_cached, authority_final, 1)`) is the only pending→verified path. `closeRound()` reads `status='verified'`, never inserts `pending`, never changes event status.
- Only events without any `physi_block_txs` row enter a block; one event appears in at most one block. `tx_root = sha256(sortedEventIds.join(","))` or `GENESIS` for zero.
- Pending events survive every close. Empty rounds close contiguously with zero transactions. `closeRound()` serializes concurrent closes with `FOR UPDATE` and settles winner/reward/log/schedule/link/header in one transaction.
- Migration `017_block_event_truth.sql`: removes only unvoted open-round placeholders, fails closed on legacy duplicates, unique index on `physi_block_txs(event_id)`. Production preflight (`scripts/check-block-history.mjs`) must show `duplicate_events: 0`; closed history is never silently repaired.
- Rewards: `1 $PHY` round reward to lowest ticket, `0.5 $PHY` first-win inviter reward when actually paid, `10,000 $PHY` wallet cap, no XP/streak/difficulty bonuses.
- Transfers: authenticated sender, recipient handle, 2% burn (min 0.01), net credited, recipient capped at 10,000 $PHY, atomic debit+credit+ledger. No cash-out.
- Mining does not verify timetable truth. `ROUND_SECS = 120`. `physi_pending_swaps` schedule hints are distinct from timetable verification and block transactions.
- `v3-round:` proof prefix is an API wire-format identifier, not branding.

## Auth flow

`POST /api/profile` → `POST /api/auth/session {user_id, password, enroll:true}` (one-time, while no password) → `POST /api/auth/session {user_id, password}` (login) → `POST /api/mining Authorization: Bearer <token>` (own wallet only). `AUTH_SECRET` and `DATABASE_URL` required.

## Verification

- `npx tsc --noEmit` exit 0.
- `node scripts/check.mjs` exit 0.
- `npm run build` exit 0.
- `npm run test:api` (29/29 against scratch server), `npm run test:chain` (scratch `physi_merge_test`, `PHYSI_TEST_DB=1`).
- No `MOCK_*` in app/components/lib/scripts/docs. No school name. No `NEXT_PUBLIC_THEME`/`REDIS`/Solana/service-worker config.

## Publication boundary

End with a local merged preview only. Do not push, deploy, repoint `physicoin.vercel.app`, or archive v2 without explicit user authorization. Preview approval + Vercel access required before deploy.
