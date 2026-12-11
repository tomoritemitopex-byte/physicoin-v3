# PHYSI

Student-powered advisory feed for campus timetable changes. Post a venue change → coursemates
confirm it by weighted quorum → confirmed changes are sealed into the PhysiChain block chain.
Rep (`$PHY`) is experimental campus credit, not a real coin. No cash-out, no token sale, no
guaranteed value.

Public app: `https://physicoin.vercel.app`. Older PHYSI repos on this account are legacy and not
part of this codebase.

## What it is

- Four doors: Road (`/app/roadmap`), Feed (`/app`), Mine (`/app/mining`), Profile (`/app/profile`).
- Timetable posts start `pending`. Coursemates cast weighted yes/no votes; when the required
  weight is reached the post is confirmed. A mined round may then seal it into a block. Mining
  seals ordering — it does not verify real-world truth.
- One round winner per round: the lowest ticket wins `1 $PHY`, ties go to the earliest
  submission. Empty rounds still chain. One event appears in at most one block.
- `$PHY` balance is capped at 10,000. An invited first win pays 0.5 `$PHY` to the inviter when
  actually paid. No XP, streak, or difficulty bonuses change payouts.

## Running locally

You need Node 22, a Postgres database, and an auth secret.

```bash
npm install
npm run migrate          # apply schema + migrations (idempotent)
npm run dev              # localhost:3000
```

Environment variables (put them in `.env.local`, never commit them):

- `DATABASE_URL` — Postgres connection string (Neon serverless in production, any local Postgres
  for development)
- `AUTH_SECRET` — required for profile, session, mining, and transfers

Without a `DATABASE_URL` the build still passes and the app runs with empty feeds.

## Build, checks, tests

```bash
npm run build            # runs migrate first, then next build
npm run check            # schema pre-flight, uuid guards, block-placeholder checks
npm run test:api         # API regression suite (needs a running dev server)
npm run test:chain       # chain-truth regression (needs a scratch DB with PHYSI_TEST_DB=1)
npm run start            # serve the production build
```

On Vercel, set `DATABASE_URL` and `AUTH_SECRET` for all environments (builds included) and
redeploy.

## Schema and migrations

`database/schema.sql` is the schema source of truth. Changes go through append-only, ordered
files in `database/migrations/`, each applied once and tracked in `physi_migrations`. Migration
`017_block_event_truth.sql` has a production preflight: `scripts/check-block-history.mjs` must
report `duplicate_events: 0` before it runs.

## About `$PHY`

`$PHY` is experimental campus credit. It is not naira-backed, has no market value, no trading
venue, and no cash-out path. This is not investment advice.

PHYSI is not official university communication. It is not run by or affiliated with any school,
and no school name appears in the product. Don't rely on it for official scheduling decisions.
