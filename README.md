# PHYSI

Student-powered advisory feed for campus timetable changes. Post a venue change → coursemates confirm it by weighted quorum → confirmed changes are sealed into the PhysiChain block chain. Rep (`$PHY`) is experimental campus credit, not a real coin. No cash-out, no token sale, no guaranteed value.

Canonical app: **physicoin-v3** (this repository). Engine: **PhysiChain**. Public server: `https://physicoin.vercel.app`.

This is the v3 canonical build. There is **no v2 runtime, no v2 data, no v2 auth, no v2 adapters, and no Solana** in this repository. The older `physicoin/` Solana-era root is reference-only and is never read from, migrated against, or merged into this repo.

## What it is

- Four doors: Road (`/app/roadmap`), Feed (`/app`), Mine (`/app/mining`), Profile (`/app/profile`).
- Timetable posts start `pending`; coursemates cast weighted yes/no votes; when required weight is reached the post is **confirmed** (`castVote()`), then a mined round may **seal** it into a block (`closeRound()`). Mining seals ordering — it does not verify real-world truth.
- One round winner per round: the **lowest ticket** wins `1 $PHY`; ties go to earliest submission. Empty rounds still chain. One event appears in at most one block.
- `$PHY` balance cap: `10,000 $PHY`. Invited first win pays a separate `0.5 $PHY` to the inviter when actually paid. No XP, streak, difficulty, bar, or session bonus changes payout.

## Prerequisites

- Node ≥ 22 (engines field is `22.x`; use `nvm use 22` / `v22.23.2`).
- `npm install`
- `DATABASE_URL` — Postgres connection string (Neon serverless in production; local scratch Postgres for development).
- `AUTH_SECRET` — required for any authenticated/session flow (profile, session, mining, transfers). Never commit it.

## Scratch database setup (local Postgres)

The scratch Postgres at `127.0.0.1:55432` is the development database. Do not point these commands at production.

```bash
export PATH="/usr/lib/postgresql/16/bin:$PATH"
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
```

Never copy a production `.env.local` (it contains production `DATABASE_URL`). Never print `DATABASE_URL`, `AUTH_SECRET`, passwords, tokens, or keys.

## Build / dev / test

```bash
npm install
npm run migrate          # apply schema + append-only migrations (idempotent)
npm run build            # build-time migration runs first, then next build
npm run dev              # localhost:3000
npm run check            # pre-flight: schema, uuid guards, no timetable block placeholders
npm run test:api         # API regression suite against a running scratch server
npm run test:chain       # chain-truth regression (requires PHYSI_TEST_DB=1 + scratch DB)
npm run start            # serve .next/
```

- `npm run build` runs `node scripts/migrate.mjs` first, applying the full `database/schema.sql`. It requires `DATABASE_URL` at build time; without it the migrate step skips gracefully and the app degrades (`ok:false`, empty feeds).
- On Vercel, set `DATABASE_URL` and `AUTH_SECRET` for **all** environments (including builds) and redeploy.

## Schema and migrations

- Schema source of truth: `database/schema.sql` (all `physi_*` tables, idempotent `IF NOT EXISTS`).
- Changes go through append-only, ordered `database/migrations/*.sql` (002 … 017), each applied once and tracked in `physi_migrations`.
- **Never run v2 migrations against v3.** v2's schema (`physicoin/database/schema.physi.sql`) and `physi_*` names belong to the old Solana build.

### Migration 017 production preflight

`database/migrations/017_block_event_truth.sql` removes only unvoted open-round mempool placeholders, then fails closed on legacy duplicates (`1/CASE...` guard), then adds a unique index on `physi_block_txs(event_id)`. Closed history is never rewritten.

Production gate: explicit read-only preflight (`scripts/check-block-history.mjs`) must show `duplicate_events: 0` after removing hypothetical open placeholders; closed pending links require human review. If production access is unavailable, the gate stays blocked — do not deploy migration `017`. A blocked local `localhost:5433` is not production evidence.

## No service worker, no offline queue

There is no service worker and no offline event queue in this merge. Live data can fail; there is no fabricated fallback and no static illustrated cache.

## $PHY status

`$PHY` is experimental campus credit. It is **not** naira-backed, has no guaranteed market value, no trading venue, no cash-out path, and no token sale. PHYSI makes no promise of public or government adoption and no external reward or profit promise. `$PHY` records need not imply legal property; this is not investment advice.

## Advisory status

PHYSI is not official university communication and is not run by, endorsed by, or affiliated with any school or institution. No school name is used anywhere in the product. Do not rely on PHYSI for safety-critical or official scheduling decisions.

## OBD

The OBD miner on the cloud box and the Verus home rig are outside this repo and are untouched by v3. Do not modify them.

## Preview / publication gates

1. User approves the merged local preview.
2. Vercel access is confirmed before deploy.
3. Repoint `physicoin.vercel.app` only after approval.
4. Archive v2 only after repoint.

Do not push, deploy, repoint the domain, or archive v2 without explicit authorization. Do not claim this README existed before it was created.
