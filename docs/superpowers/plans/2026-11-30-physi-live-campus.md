# PHYSI Live Radar + Cinematic Campus Implementation Plan

> **Depends on:** `2026-11-29-physi-chain-truth-shell.md` being green and verified. Plan 1 stops before Plan 2 starts.  
> **Source spec:** `docs/superpowers/specs/2026-11-28-physi-merge-design.md` sections 5–8, 10–14.  
> **Goal:** Surface real PhysiChain data only — landing radar, four-door navigation targeting, real event states on Road, cinematic original-artwork campus world, honest phone/static/reduced-motion fallbacks — with zero invented usage.  
> **Publication boundary:** Still no push/deploy/domain switch/OBD change in this plan. Present local merged preview only after both plans pass their gates.

## Division of labor with Plan 1 (do not duplicate)

Plan 1 owns the engine/API fixes Plan 2 assumes are done:

| Plan 1 owns (complete before Plan 2 starts) | Plan 2 owns (UI wiring on top of Plan 1) |
|---|---|
| `closeRound()` atomicity + verified-only selection (Invariant 4) | `LiveRadar.tsx` creation + landing wiring |
| `database/migrations/017_block_event_truth.sql` + `check:blocks` | Road `VoteButtons` Bearer-token auth + `NO_TOKEN`/`BAD_TOKEN`/`REVOKED` handling + `SEALED` |
| `app/api/timetable/route.ts`: remove `physi_block_txs` placeholder insert | `QuizPost.tsx` / `RoadClient.tsx`: remove duplicate `fetch("/api/mining")` after posting |
| `components/ui/LiveVote.tsx`: weighted-quorum wording, no "sealed into chain" | `RoadClient.tsx`: Heat Hall/hottest/×1.5 removal, `waiting\|confirmed\|quiet` states |
| `components/ui/AppNav.tsx`: four tabs, exact active, `aria-current` | `RoadStatic.tsx`: dark PHYSI palette, Africa/Lagos lighting, reduced-motion (incl. SMIL) |
| `app/app/timetable/page.tsx`: `redirect("/app")` | `CampusCanvas.tsx`: static fallback, low-power detection |
| `app/layout.tsx` metadata / PHYSI naming / dark shell | Landing Chain door card addition |
| `app/app/page.tsx`: remove "eight classmates", mining truth copy | Road cinematic camera travel + arrival sequence |

If any Plan 1 row is not green, do not start Plan 2.

## Architecture and ownership

- All data queries use existing v3 domain functions (`listEvents`, `getTally`, `currentRound`, `stats`, `recentRounds`, `verifyChain`) already consumed by `app/app/page`, `app/page`, `app/app/schedule`, `app/app/roadmap`. No new domain code unless Plan 2 explicitly creates a genuinely missing read.
- `app/page.tsx` owns landing; replace v2 hard-coded radar composition with a real-data `LiveRadar` client component populated from events/tallies/current round.
- `components/road/LiveRadar.tsx` created; `components/ui/LiveVote.tsx` wording fixed by Plan 1 (weighted quorum, no "classmates"/"sealed into chain"); this plan owns Road-specific `VoteButtons` authentication (Bearer token + error handling + `SEALED` on promoted).
- `components/road/RoadStatic.tsx` and `RoadClient.tsx` evolve into cinematic Road; `CampusCanvas.tsx` stays as the optional illustrated layer. `lib/campus.ts` remains the single geometry source; no duplicated `NODE_POSITIONS` anywhere.
- `lib/db.ts`, `lib/domains/*`, routes, migrations, proof engine untouched by this plan except read-only additions. Plan 2 does NOT remove the timetable `physi_block_txs` insert — that is Plan 1 Task 3 Step 2.
- Existing secondary routes `/app/schedule`, `/app/rounds`, `/app/board`, `/app/messages`, `/app/game`, `/app/admin/*` remain reachable from Profile or direct links; no route renamed.

## Invariants

1. Radar shows only actual venue, title, time, status, and tally from `physi_events`/`physi_verifications`. Empty state is honest; never hard-coded lectures, confidence %, decay timers, or decorative counts.
2. Radar rotates only when more than one real signal exists. Controls have accessible names and reduced-motion support; rotation stops under `prefers-reduced-motion`.
3. Cinematic Road uses optimized SVG/CSS/image assets, no WebGL heavy dependency, no free-roaming 3D game. Camera travel is optional animation; reduced motion pins camera and disables parallax/pulse/marquee.
4. Pending/confirmed/quiet building states map to actual DB `status` and confirmed inclusion (Plan 1). Decorative lights are never counts or progress.
5. No `MOCK_*`, no fake accounts/characters/activity, no seeds/passwords/private keys, no school name/institution identity.
6. Votes signed-in from Road send a Bearer session and `verifier_id`; `NO_TOKEN`/`BAD_TOKEN`/`REVOKED` reconnect and preserve the intended action where practical.
7. Posting from Feed/Road uses `POST /api/timetable` through authenticated existing endpoints only; no invisible second mining submit. Existing offline queue stays only if documented as a deliberate user-controlled fallback; otherwise removed in this plan.
8. Phone performance target: static illustrated fallback for low-power devices; animations disabled under reduced motion; no heavy always-on canvas loop on small screens unless frame budget measured acceptable.

---

## Task 1: Baseline with Plan 1 green

- [ ] Plan 1 complete: chain tests, `check:blocks`, `check.mjs`, 29/29, real proof smoke on isolated scratch chain, production build, honesty scan, PHYSI shell.
- [ ] Record exact Plan 1 outputs (`/tmp/opencode/physi-chain-red.log`, `/tmp/opencode/physi-chain-green.log`, `/tmp/opencode/physi-api-baseline.log`, build output hash).
- [ ] Confirm no uncommitted unrelated changes that Plan 2 would collide with.

---

## Task 2: Real-data landing radar

**Create `components/road/LiveRadar.tsx`; update `app/page.tsx`.**

### Step 1: Data contract
Add/confirm one existing read query returns active pending events ordered recency:

```ts
// app/page.tsx loadLive already calls listEvents({ limit: 60 }).
// Pass pending events and currentRound to LiveRadar.
```

No new domain function needed unless `listEvents` ordering is unsuitable; if sorting is needed, do it in TypeScript from returned rows.

### Step 2: Component
Props:
```ts
type Signal = { id: string; title: string; venue: string; event_date: string; event_time: string; status: string; severity?: string; scope_type: string; scope_value?: string | null; yes: number; no: number; required: number; created_at?: string };
type RadarProps = { signals: Signal[]; round: any; onSelect: (signal: Signal) => void };
```

Behavior:
- `signals.length === 0`: honest empty card: “Nothing has moved yet. Be the first to post a venue change.” with buttons to `/app` post and `/join`. No “92% confidence”/“decays in 18m”/hard-coded signal list.
- `signals.length === 1`: show that one real signal; no auto-rotation.
- `signals.length > 1`: rotate every ≥5s, accessible prev/next buttons with `aria-label`, `role="tabpanel"` indicators, pause on hover/focus. Under `prefers-reduced-motion`: rotation disabled, first signal shown, controls still work.
- Per signal: venue (heading), title/time/severity, real yes/no/required weights, status pill pending/verified, link to Feed or Road via `onSelect`. Never show percentage confidence as factual; say “quorum reached” only when `yes >= required`.
- Tone colors: lime confirmed/verified, amber pending, red error/closed-with-no. Never text on low contrast.

### Step 3: Landing wiring
Replace the v2-style console/radar area or add radar above the protocol section in `app/page.tsx`:
- Feed current pending events from `listEvents`, tallies via `getTally` per pending event (bounded; tolerate failures per event and degrade to zero tally).
- `currentRound()` for adjacent live context (bar, round number, ends_in) only.
- Link selected signal to `/app#vote` (Feed) or building context in Road (plan 2 campus state) — no invented “verify at venue” button to nonexistent page.
- Footer `/terms` already exists in landing; keep.
- Honesty: `users`/`slips`/`verified`/`proofs` stats remain real stats queries only; no rounding into fake growth.

### Step 4: Accessibility
- Radar region `aria-label="Live campus signals"`; each signal card named; rotation status announced politely; buttons keyboard operable; focus visible.
- `role="status"` for empty state; no autoplay sound.

### Step 5: Tests
- Unit/integration on scratch DB: zero events renders empty + real post action; one pending event renders venue/time/tally; two+ events rotates only when not reduced-motion; rotation stops; statuses map correctly; links point to real routes.
- No mocked API; real `listEvents`/`getTally` against scratch.
- Commit only after user authorization.

---

## Task 3: Road signed-in voting and posting fix

**Files:** `components/road/RoadClient.tsx`, `components/road/QuizPost.tsx`, `components/ui/LiveVote.tsx` (wiring), `app/app/page.tsx`.

### Step 1: Authenticated Road vote

`RoadClient.tsx` `VoteButtons` (lines 143–193) currently POSTs to `/api/verify` with **no `authorization: Bearer` header**, so every signed-in Road voter receives `NO_TOKEN`. Plan 1 fixes the shared `components/ui/LiveVote.tsx` wording (weighted quorum, no "classmates"/"sealed into chain"); Plan 2 owns this Road-component fix:

- Read `token = localStorage.getItem("physi_session") || ""` and send `authorization: Bearer ${token}` header.
- If no `uid`: "Create a handle on Profile first."
- If no token: "Unlock your wallet on Profile, then come back."
- `NO_TOKEN`/`BAD_TOKEN`/`REVOKED`: message + reconnect button to `/app/profile`; preserve vote intent via `localStorage.setItem("physi_pending_vote", JSON.stringify({event_id, vote}))` — UI intent only, never a backend queue.
- On reconnect, offer to retry the pending vote.
- `SELF_VOUCH`, `UNKNOWN_EVENT`, `BAD_VOTE`, network errors mapped to honest messages.
- On `promoted`: show `SEALED` moment (Plan 1 wording) + `router.refresh()`; never claim block already closed.
- On non-promoted yes: "Counted — real weight for quorum" with live `yes/required` weights; no: "Counted."
- Disable while busy; restore after.
- Never green-tick an unvoted event.

### Step 2: Posting from Road/Feed

Plan 1 removes the `physi_block_txs` placeholder insert from `app/api/timetable/route.ts`. Plan 2 removes the client-side duplicate mining:

- `QuizPost.tsx`: POST once to `POST /api/timetable` with existing authenticated token. Remove the separate background `fetch("/api/mining")` after posting. Show `mining` outcome only from the timetable response if present (ticket/round/skipped reason). Say "Posted — awaiting votes" not "mined".
- `RoadClient.tsx`: `syncPendingPosts()` retries queued posts to `/api/timetable` and fires `fetch("/api/mining")` for each synced post — remove the `fetch("/api/mining")` block.
- Remove `queuePending`/`syncPendingPosts` offline queue and `physi_pending_posts`, `physi_timetable_cache`, `physi_heat_boost`, `physi_heat_cache` cache keys entirely — no service worker/offline caching in this merge.


### Step 3: Feed/Road event tiles
Show `verified` as `✓ confirmed · block #N` when inclusion data available (Plan 2 campus state can expose `block_round`; otherwise `✓ confirmed · awaiting block`). Pending: `· waiting on votes`. Feed uses real times/dates from `listEvents`; no relative fake “2m ago”.

---

## Task 4: Cinematic campus Road

**Files:** `components/road/RoadStatic.tsx`, `RoadClient.tsx`, `CampusCanvas.tsx`, `lib/campus.ts`, `app/app/roadmap/page.tsx`, `app/globals.css`, `tailwind.config.ts`.

### Step 1: Preserve shared geometry
`lib/campus.ts` `BUILDINGS`, `LEVELS`, `NODE_POSITIONS`, `roadPath()` remain single source. No component duplicates node positions. Add optional per-building `state` keyed to building id only for rendering: `waiting | confirmed | quiet`, derived from real events in `RoadClient` and passed down.

### Step 2: RoadStatic (SSR, stays non-client)
- Original layered SVG artwork: winding path via `roadPath()`, eight department buildings with textured roof/wall fills, trees, secondary paths, fields, water, signs, lamps, fences, distant scenery. `roadPath()` + `NODE_POSITIONS` is the geometry backbone only — the full artwork inventory (buildings, trees, water, signs, lamps, fences, scenery) must be added, placed at or interpolated between `NODE_POSITIONS`, never duplicating node positions.
- Dark PHYSI palette via **new** CSS custom properties under distinct names: page `#05070a`, surfaces `#0b1118`/`#101923`, elevated `#172330`, border `#2b4050`, text `#edf7f6`, muted `#a9bbc4`, cyan `#55d6ff`, lime `#b8f345`, amber `#ffc857`, red `#ff6b57`, focus cyan. Do **not** remap existing tailwind aliases (`ink`, `lime`, `blue`, `coral`, `brick`, `green`, `sky`, `accent`, `forest`) — untouched secondary routes depend on them. Add new vars and use them in RoadStatic/CampusCanvas.
- Campus-time lighting for dawn/day/sunset/night using `Africa/Lagos`, computed server-side at render (CSS custom property on wrapper or inline SVG class) — no JS needed to paint initial view-source `<path>`.
- Reconcile pre-existing drift: `RoadStatic.tsx` line 13 uses `from-sky via-sky-2 to-green-50`; `sky-2`/`green-50` don’t exist in `tailwind.config.ts`, and `sky` is mis-mapped to `#c6f135` (lime). Replace with explicit dark PHYSI colors.
- Buildings drawn with original geometry (rects + polygons), textured via SVG patterns/noise or CSS fill; icons as text labels or original SVG marks, not emoji presented as users.
- No school names; department labels are generic (Anatomy, Physiology, etc.) and not institution identity.
- Static fallback: if CSS custom properties or SVG filters unsupported, solid fills remain readable; structure never depends on animation.
- SSR contract preserved: `RoadStatic` remains a Server Component (no `"use client"`), so view-source contains the `<path d=...>` from `roadPath()`.

### Step 3: RoadClient (client overlay)
- Mounts over RoadStatic; reads real events from `listEvents` server-passed props.
- **Remove all invented activity:** delete the Heat Hall strip, `hottest hall`, “Next ticket ×1.5”, `heatBadgePop`/`hallPulse` inline pulses, `counts` labels, and the `setInterval(fetchHeat, 30000)` poll. Per-building label shows only `waiting | confirmed | quiet` derived from real `listEvents` status; no decorative activity counts.
- Building active state: `waiting` if pending event for that building; `confirmed` if verified/included; `quiet` otherwise. No heat score, no “hottest hall”, no next-ticket multiplier.
- Tap a building opens level chips (100L–600L) and the real feed/vote for that building’s pending events. Confirmed building shows completion state tied to actual block inclusion only when available.
- Camera travel: optional smooth SVG `viewBox` pan or CSS transform along road path; reduced motion disables camera/parallax and all animation; prefer `requestAnimationFrame` cancelled on unmount; frame budget respected on phone (no continuous heavy loop). First-visit brief arrival sequence optional; returning visitors go straight to current activity.
- Pending beacon/confirmation lighting on relevant building only; seal pulse toward chain vault only as decorative overlay tied to an actual recent `SEALED` event from local state, never fabricated counts. SVG `<animate>` elements and inline `style.animation` are gated under `prefers-reduced-motion` (they are not covered by the CSS media query alone).

### Step 4: CampusCanvas
Keep as optional illustrated layer beneath/around Road. Same palette, reduced-motion off, static fallback. Not counted as activity. **Add a low-power static fallback:** detect low-power devices via `navigator.deviceMemory`/`hardwareConcurrency` or screen size and render the static illustrated Road without the canvas loop; reduced motion disables all canvas animation. Canvas draws once (no `requestAnimationFrame` loop); if a loop is ever added, gate it behind reduced-motion and device-capability checks and cancel on unmount.

### Step 5: Page wiring
`app/app/roadmap/page.tsx` passes `events` and derived per-building states to `RoadClient`; keeps `RoadStatic` SSR; keeps `CampusCanvas` optional. No cached feed (`force-dynamic`, `revalidate=0`).

### Step 6: Tests/inspection
- Inspect generated SVG/artwork directly; view-source contains `<path>`.
- Phone `390x844`, desktop `1440x1000`, reduced motion on/off, keyboard, contrast, no horizontal scroll.
- Verify no school name, no `MOCK_`, no hard-coded confidence, no unsupported payout copy.
- Isolated Playwright under `/tmp/opencode`, `PLAYWRIGHT_BROWSERS_PATH=/tmp/opencode/physi-playwright-browsers`, never modify `ms-playwright`.

---

## Task 5: Four-door navigation and secondary reachability

**File:** `components/ui/AppNav.tsx` (shared four-item constant), Profile or existing entries own secondary links.

- Desktop + mobile bottom nav: Road `/app/roadmap`, Feed `/app`, Mine `/app/mining`, Profile `/app/profile` exactly, same order. Active only exact match (Feed not active on `/app/roadmap`).
- `aria-current="page"`, 44px targets, visible focus, safe-area bottom padding, no horizontal overflow.
- `/app/timetable → /app` redirect (Plan 1 page). Timetable links `/app/schedule`; Chain links `/app/rounds` and `/live`; Board `/app/board`; messages/game/admin reachable through Profile or direct secondary entries — assign explicit ownership and click-through checks, not only direct URL visits.
- Landing doors remain Road/Mine/Timetable/Chain but are not part of AppNav four doors; preserve their honest labels.
- Commit only after user authorization.

---

## Task 6: Honesty, accessibility, and empty states audit

**Files:** all app screens and components touched in Tasks 2–4 plus `app/app/board`, `app/app/mining`, `app/live`, `components/live/LiveChain`.

- Empty: “Nobody has posted yet” + real post/join action; never sample feed.
- Pending: real tally weights + quorum wording; never “8 classmates”.
- Confirmed: `✓ confirmed · block #N` or awaiting block; never “sealed into chain” from a vote alone.
- Error: retry + live-data failure explanation; no fabricated fallback.
- Signed-out: `/join` then return to intended action; `/app/profile` only unlock/reconnect.
- Expired/invalid session: preserve intent where practical; explain reconnect.
- Reduced motion: animations off, immediate state changes retained; static fallback available.
- Phone/desktop renders captured under `/tmp/opencode`.
- OBD/Verus untouched; re-read `/home/tomoritemitopex/obd-miner/obd.log` after tests.

---

## Task 7: Visual/documentation deliverables

- `docs/PHYSI-DESIGN-SYSTEM.md`: asset provenance (original SVG/CSS only), palette, typography, spacing, Africa/Lagos time, screen inventory, SSR/reduced-motion/static fallback contract, no invented counts, no school identity. Mark cinematic Road completion only after Task 4 passes.
- Update Plan 1’s honesty scan to include `components/road/LiveRadar.tsx`, `RoadClient.tsx`, `QuizPost.tsx`, `app/app/game/page.tsx` patterns “8 mates”/“8 YES = green tick”.
- No service worker or offline caching added.

---

## Task 8: Plan 2 verification gates

Run on Node 22, scratch DB, after Plan 1 green:

```bash
npm run check
npm run test:chain
node scripts/check.mjs
npm run check:blocks
npm run migrate
npm run test:chain
bash scripts/api-regress.sh http://127.0.0.1:3111   # 29/29 unchanged
npm run build
```

Adds radar/road/campus acceptance:

**Preconditions (all Plan 1, must be green before Plan 2 runs):**
- `components/ui/LiveVote.tsx` weighted-quorum wording, no "classmates"/"sealed into chain"
- `app/api/timetable/route.ts` has no `INSERT INTO physi_block_txs` (lines 71–78 removed)
- `components/ui/AppNav.tsx` exactly 4 tabs Road/Feed/Mine/Profile, same order desktop+mobile, exact active match, `aria-current="page"`
- `app/app/timetable/page.tsx` exists and redirects to `/app`
- `app/app/page.tsx` no "eight classmates"; `app/app/schedule/page.tsx` no "eight classmates"; `components/live/LiveChain.tsx` no "8 classmates each"

**Radar acceptance:**
- `components/road/LiveRadar.tsx` exists and is rendered by `app/page.tsx`
- Zero real signals → honest empty + post/join action
- One pending real signal → venue/time/tally/status; no rotation
- Two+ pending signals → rotation on (≥5s), stops under reduced motion/hover; controls accessible (`aria-label` prev/next, `role="tabpanel"` indicators)

**Road/campus acceptance:**
- Pending building active on Road; confirmed building shows real block inclusion or awaiting block; quiet building available, no fake progress
- Signed-in Road vote succeeds with Bearer token; `NO_TOKEN`/`BAD_TOKEN`/`REVOKED` reconnect; `promoted` shows SEALED; no unvoted green tick
- Posting from Road/Feed creates pending event only; no duplicate invisible `/api/mining` submit (removed from `QuizPost.tsx` and `RoadClient.tsx`)
- `RoadStatic.tsx` dark PHYSI palette (new CSS vars only), Africa/Lagos dawn/day/sunset/night lighting server-side, no light `from-sky via-sky-2 to-green-50`
- `RoadStatic.tsx` SSR non-client: view-source contains `<path d=...>` from `roadPath()`
- SVG `<animate>` SMIL and inline `style.animation` gated under `prefers-reduced-motion` (CSS media query alone does not stop SMIL)
- `CampusCanvas.tsx` static illustrated fallback for low-power devices; no continuous canvas loop on small screens
- Heat Hall / "hottest hall" / "Next ticket ×1.5" removed from `RoadClient.tsx`; no `physi_timetable_cache`/`physi_pending_posts`/`physi_heat_boost`/`physi_heat_cache` cache keys; no `queuePending`/`syncPendingPosts`

**Navigation/general acceptance:**
- `/app/timetable` redirects; four nav items work; secondary reachability click-through (messages via Profile; game/admin owned by Profile)
- Empty/pending/confirmed/error/signed-out/offline-retry states inspected; readable contrast; phone/desktop; reduced motion
- `/api/rounds?view=chain&limit=500` `valid:true`; no school name/mock/confidence/payout overclaim
- Re-read OBD log: shares still accepted; OBD/Verus untouched.

Stop green. Only user authorizes commits and publication; Plan 2 does not deploy or repoint `physicoin.vercel.app`.
