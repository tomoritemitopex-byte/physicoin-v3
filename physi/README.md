# PHYSI — SvelteKit rebuild

PHYSI is a student-powered advisory feed for campus timetable changes. Post a venue change →
coursemates confirm it by weighted quorum → confirmed changes are sealed into the PhysiChain
block chain. `$PHY` is experimental campus credit, not a real coin. No cash-out, no token sale,
no guaranteed value. Advisory, not official university communication.

This folder is a clean rebuild of the product with **SvelteKit only** — no Next.js, React, or
Vercel-specific code. It sits beside the old app at the repo root and does not touch it.

## What is here

- Four doors: Road (`/app/roadmap`), Feed (`/app`), Mine (`/app/mining`), Profile (`/app/profile`).
- Landing (`/`), Join (`/join`), Terms (`/terms`), Live chain (`/live`).
- Server routes under `src/routes/api/**` with the same paths and behaviour as the old API
  (48 endpoints: health, stats, profile, auth, timetable, verify, mining, rounds, schedule,
  faucet, wallet, dm, halls, estate, schools, …).
- Server logic in `src/lib/server/`: the same domain modules, proof engine and database layer,
  with the same Postgres schema (`database/schema.sql` + `database/migrations/`).
- The futuristic "Moving House" world: persistent backdrop, camera-flight doors, pointer and
  scroll parallax, CSS 3D block and spinning coin, physical vote drop and mine press, numbers
  as objects. Fonts are bundled (`@fontsource`) — no external font request.

## Requirements

- Node 22 (or newer)
- A Postgres database
- An auth secret

## Install and run

```bash
cd physi
npm install
npm run migrate     # apply database/schema.sql + migrations (idempotent; skips if DATABASE_URL is unset)
npm run dev         # http://localhost:5173
```

Environment variables (names only — put values in `.env` or your shell; never commit secrets):

- `DATABASE_URL` — Postgres connection string (required for any real data; without it the app
  still boots and shows honest empty states).
- `AUTH_SECRET` — session signing secret (required for profile, session, mining, transfers).
- `SERVER_URL` — optional public base URL.
- `PROOF_BIN` — optional path to the `physi-proof` binary; falls back to the pure-TS grind.
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` — optional `/api/notify` channel.

## Build and serve

```bash
npm run build       # vite build → build/ (adapter-node)
npm run start       # node build, default port 3000 (override with PORT=…)
```

## Checks and tests

```bash
npm run check       # svelte-kit sync + svelte-check (types and Svelte templates)
npm run check:types # tsc --noEmit over the generated SvelteKit types
npm run test:props  # property tests for the proof engine + truth-invariant tests
```

## Truth invariants (unchanged from the old app)

- Voting confirms; mining seals. Only weighted quorum (`COALESCE(vote_weight_cached, authority_final, 1)`)
  moves a notice from pending to verified.
- One event appears in at most one block. `tx_root` is the SHA256 of sorted event ids, or `GENESIS`.
- One round winner: lowest ticket wins `1 $PHY` (ties to earliest submission). Empty rounds still chain.
- Invited first win pays a separate `0.5 $PHY` to the inviter when actually paid.
- Wallet balance is capped at `10,000 $PHY`. No XP, streak, difficulty, or session bonus.
- Transfers burn `2%` (minimum `0.01`) and credit the net amount; recipient capped at 10,000. No cash-out.
- `ROUND_SECS = 120`, `25` entries per round, `64` browser tickets per tap.

## About `$PHY`

`$PHY` is experimental campus credit. It is not backed by fiat, has no market value, no trading
venue, and no cash-out path. This is not investment advice. PHYSI is not official university
communication and no school name appears in the product.
