# Miner guide — everything a machine needs, nothing else

## Server

- Production: **https://physicoin.vercel.app** (canonical `physicoin-v3` deployment).
- Canonical addresses live in `lib/config.ts` (`PUBLIC_SERVER_URL`, `serverUrl()` honoring `SERVER_URL`).
- Round status: `GET /api/mining?round=current` → `{round, lattice_order, difficulty, ends_in_secs, leader, reward, ...}`.
- Rounds target **ROUND_SECS = 120** seconds. A stale round number is rejected, no exceptions.

## Install

- Linux: download `physi-proof` from this repo's **Releases** page, `chmod +x`.
- Elsewhere: install Rust (rustup.rs), clone this repo,
  `cargo build --release -p physi-proof` (zero extra dependencies).
- Sanity: `./physi-proof mine hello 60 64` must print one JSON line:
  `{"nonce":…,"score":…,"grid_hex":"…"}`. If it does, your engine works.
- `PROOF_BIN` (proof binary path) is used where the code actually invokes it; serverless hosts fall back to the pure-TS grind.

## Wallet

- Create a handle: `POST <server>/api/profile`
  `{full_name, nickname, programme, level}` → save the returned user `id`.
  Nickname rules: lowercase a-z0-9_, must contain `_` and a digit.
- That `id` is the wallet. Never lose it.
- Set a password (8–128 characters) through one-time session enrollment — see the flow below.

## Auth flow (current)

1. `POST <server>/api/profile` — create the wallet/handle.
2. `POST <server>/api/auth/session` `{user_id, password, enroll: true}` — one-time enrollment, only while no password exists.
3. `POST <server>/api/auth/session` `{user_id, password}` — subsequent login; returns the session token.
4. `POST <server>/api/mining` with `Authorization: Bearer <token>` — submit your own wallet's proof only.

`AUTH_SECRET` is required server-side for signed sessions; `DATABASE_URL` is required for database access. Send the token exactly as the API accepts it; never print a real token.

## The loop (run forever, every few seconds)

1. **Read the round fresh** — `GET /api/mining?round=current`. A stale round number is rejected, no exceptions.
2. **Grind ONE proof (v1 lottery):**
   `./physi-proof mine-lottery "<round>:<wallet>:<salt>" <bar> <nonces> [order]`
   - Any grid at/under the bar qualifies; the **lowest ticket wins** the round.
   - `<salt>`: fresh random string EVERY attempt. Reused salt = rejection.
   - Challenge also accepts a `v3-round:` prefix — either shape verifies. `v3-round:` is an API wire-format identifier, not branding.
   - Grid output: nibble form (72 chars for 6×6). Older binaries emit byte-pair form (144 chars) — the server reads both.
   - The server recomputes score AND ticket from your nonce+grid. Claimed values are cross-checked, never trusted. Hand-made grids fail: every grid must derive from its (challenge, nonce) through the fixed climb.
3. **Submit:** `POST <server>/api/mining`
   `{user_id, round, nonce, grid_hex, score, salt, ticket_hex, version: 1, token}`
   - `token`: your wallet's session — `POST <server>/api/auth/session` → `{token}`. Submits without the wallet's own live token are refused (`NO_TOKEN`); a token for a different wallet is refused (`NOT_YOUR_WALLET`). Nobody files proofs as someone else.
   - Challenge spec (`lib/proof-challenge.ts` is the single source of truth — replicate exactly):
     prefixed `v3-round:<round>:<user_id>:<salt>` or bare `<round>:<user_id>:<salt>`. Salt fresh random per attempt.

## Reply codes — read them, don't ignore them

| Reply | Meaning | Fix |
|---|---|---|
| `ok:true recorded` | Landed. Check the leader board. | — |
| `ROUND_CLOSED` | Round number went stale mid-grind. | Fetch fresh, retry. |
| `TOO_WEAK` | Score missed the bar. | More nonces, or accept it. |
| `DUPLICATE_PROOF` | Salt reused / proof already in. | Never reuse salts. |
| `BAD_PROOF` | Challenge doesn't match the mined grid, or ticket doesn't match recomputation. | Compare `<round>:<wallet>:<salt>` character-for-character. |
| `RATE_LIMITED` | Too many submits this round (25 max). | Wait for the next round. |
| Anything else | New territory. | Send the FULL reply to the maintainers. |

## Rules of the race

- **Lowest ticket per round wins `1 $PHY`.** Ties: earliest submission.
- Every proof is re-verified server-side. Fakes are rejected, never stored.
- Mining does **not** verify timetable truth. It seals ordering into the block chain; confirmation comes from weighted quorum votes (`castVote()`), not mining.
- `physi_pending_swaps` schedule hints are distinct from timetable verification and block transactions: they are consumed into a block when it closes, they do not move cells directly, and they are not part of vote weighting.

## Reward truth

- Winning ticket's handle: **1 $PHY** per round.
- Invited first win: inviter receives a separate **0.5 $PHY** first-win reward when actually paid.
- Wallet balance capped at **10,000 $PHY**; a capped wallet receives no additional balance.
- No XP, streak, difficulty, bar, or session bonus changes payout. Submitting a ticket does not mean you won.
- `WEBSITE_GRIND_NONCES` is **64**; `MAX_ROUND_SUBMITS` is **25**. Round length and bars are current engine values, not practice placeholders.

## Honest limits

- `$PHY` is experimental campus credit: no naira backing, no guaranteed value, no cash-out, no token sale, no adoption or profit promises.
- Weighted voting remains weighted: public wording says real yes/no weights and "quorum reached", never guarantees eight individuals.
- Empty rounds close contiguously with zero transactions. Confirmed events enter a block at most once; pending events survive every close and are never confirmed by mining.

Preserved behaviour: exact proof recomputation, salt freshness, round binding, order binding, v1 version, fixed climb, duplicate rejection, stale-round rejection, rate-limit (`MAX_ROUND_SUBMITS`), and lowest-ticket/earliest-tie winner selection.
