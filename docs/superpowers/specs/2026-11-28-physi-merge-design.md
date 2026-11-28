# PHYSI + PhysiChain Merge Design

**Date:** 2026-11-28  
**Status:** Approved in conversation; pending written-spec review  
**Canonical application:** `/home/tomoritemitopex/physicoin-v3`

## 1. Intent and outcome

Build one normal **PHYSI** product rather than two separate websites. Students get the original PHYSI identity, four familiar doors, and a rich game-like campus Road. Underneath, the existing v3 application supplies accounts, voting, timetable production, mining, rewards, messages, and the public chain. In documentation, that engine is called **PhysiChain**; students do not need to understand a version number.

Success means a student can join, post a venue change, vote, see quorum confirmation, mine a ticket, and find the resulting public record without crossing between products or encountering invented activity. The normal `physicoin.vercel.app` address changes only after the user approves the merged preview and supplies Vercel access.

## 2. Approved decisions

- Keep v3 as the only runtime codebase and database.
- Restore the public name **PHYSI** and the four doors **Road / Feed / Mine / Profile**.
- Use the original dark PHYSI direction: black surfaces, cyan actions, lime confirmations, amber pending states, and red warnings.
- Build a cinematic, Candy-Crush-inspired campus journey using original artwork, not Candy Crush assets.
- Preserve the v3 SEALED moment and `/live` public chain, restyled as parts of PHYSI.
- Leave the v2 test database, authentication, adapters, migrations, simulated referral voting, and old Solana-era code disconnected.
- Do not import v2's service worker or enable offline caching in this merge.
- Keep `$PHY` experimental campus credit in this deployment: not naira-backed, no cash-out, no token sale, no guaranteed market value, and no promise of public or government adoption.
- Do not pause or reconfigure OBD mining on the cloud box.

## 3. Non-goals

- No Solana integration or tradable-token launch.
- No claim that PhysiChain currently has Bitcoin-like independent consensus, public nodes, or market value.
- No free-roaming 3D game, heavy always-on WebGL world, fake characters presented as users, or invented progression.
- No wholesale repository/database merge and no v2 runtime dependency.
- No rename of the deployed GitHub/local project during implementation. Safe project renaming and v2 archival happen only after the normal address works.
- No implementation of previously advertised XP, streak, or difficulty bonuses until the engine genuinely accounts for them.

## 4. Architecture and source boundary

### Runtime kept intact

Preserve and extend the current v3 structure:

- `app/` — public and app routes.
- `components/` — presentation and client interactions.
- `lib/domains/` — accounts, events, votes, proofs, mining, rounds, and related features.
- `lib/db.ts` — v3 Postgres access.
- `database/schema.sql` and `database/migrations/` — the only schema/migration path.
- `proof/`, `bend/`, and `scripts/migrate.mjs` — existing proof/build machinery.
- `scripts/api-regress.sh` and `scripts/check.mjs` — regression and static gates.

v2 is a design reference only. Copy selected presentation ideas after adapting their data contracts; never point v2 components at the v3 database or mix authentication secrets and browser session code.

### Public naming

- Student-facing product: **PHYSI**.
- Engine in technical documentation: **PhysiChain**.
- Reputation/credit symbol: **$PHY**.
- Deployment folder and repository names remain unchanged during the merge to avoid breaking Vercel or GitHub integration.

## 5. Product map

| Door | Canonical route | Responsibility |
| --- | --- | --- |
| Road | `/app/roadmap` | Cinematic campus map, department buildings, venue notices, post/vote entry points |
| Feed | `/app` | The vote needing attention, posting, Today, Next Up, Just Confirmed |
| Mine | `/app/mining` | Real round, ticket entry, actual rewards, receipts, link to chain |
| Profile | `/app/profile` | Existing handle, wallet, messages, programme/level, and session |

- Timetable `/app/schedule` opens from Feed and Road; it is not a fifth main door.
- Chain `/app/rounds` and public `/live` open from Mine and the landing page.
- Board `/app/board` remains available for compatibility, but posting is exposed directly in Feed and Road rather than requiring users to understand a separate Board destination.
- `/app/timetable` redirects to `/app` so original Feed links do not break.
- Existing messages, game, rounds, admin, and telemetry functionality remain reachable through their existing secondary entry points.
- Landing and app footers must lead to a real `/terms` page written for current v3 behaviour.

## 6. Visual system

Restore a coherent dark PHYSI system across the landing page and every app screen:

- True-black page background and layered dark panels.
- Cyan for actions and focus, lime for confirmed/success, amber for pending, red for errors.
- Calm rounded panels instead of mixing brutalist paper cards with old soft cards.
- Readable contrast, visible keyboard focus, thumb-friendly mobile controls, and reduced-motion behaviour.
- Responsive desktop header and four-item mobile bottom navigation.
- PHYSI metadata, titles, Open Graph text, theme colour, footer, and terms. No school name or institution identity is exposed.

The public `/live` screen remains a focused chain reveal rather than inheriting the campus scenery.

## 7. Cinematic campus Road

### Artwork and motion

Create an original layered campus world with:

- A winding journey and distinct department buildings with textured roofs/walls.
- Trees, paths, fields, water, signs, lamps, fences, and distant scenery.
- Layered isometric depth, subtle parallax, smooth camera travel, and building close-ups.
- Campus-time lighting for dawn, day, sunset, and night using `Africa/Lagos`.
- Pending beacons, confirmation lighting, and a seal pulse travelling toward a chain vault.
- A brief first-visit arrival sequence; returning visitors go directly to current activity.

Use optimized image/SVG/CSS assets rather than a heavy 3D dependency. Provide a static illustrated fallback for low-power devices and disable camera/ambient movement under reduced motion. Ambient life is decorative and never included in user/activity counts.

### Real map states

- Pending change: the relevant building becomes active and opens the real vote.
- Confirmed change: the building/road receives its completed visual state.
- Quiet building: remains available for posting; it is not shown as fake progress.
- Locked/completion percentages appear only if backed by authoritative data.
- Shared road geometry remains in one geometry module; node positions are not duplicated across components.

## 8. Live landing radar

Adapt the composition of v2's `SignalRadar`, not its fixture data.

- Populate it from the same real events, tallies, and current round already available to the v3 landing page.
- Show actual venue, title, time, status, and tally information.
- Link the selected signal to its real Feed/Road action.
- Rotate only when more than one real signal exists; controls have accessible names and reduced-motion support.
- Never show the old hard-coded lectures, “92% confidence,” or “decays in 18m.”
- With no activity, show an honest empty state and a post/create-handle action.

## 9. Voting, confirmation, and block closure

### Integrity defect found during design

`lib/domains/rounds.ts` currently selects up to 12 `pending` events when a ticketed round closes, inserts them into `physi_block_txs`, and marks them `verified` regardless of vote quorum. This violates the product promise that community confirmation comes from voting.

### Required rule

**Voting confirms; mining seals.**

- `castVote()` remains the path that promotes an event when its real required quorum is reached.
- `closeRound()` must select only events already marked `verified` that are not already linked to a block.
- Pending events remain pending and are not inserted as confirmed block transactions merely because a round closed.
- `tx_count` and `tx_root` describe the confirmed events actually included.
- An event can appear in at most one block. Selection must exclude existing `physi_block_txs.event_id` rows because the table's primary key only prevents duplication within one round.
- Empty rounds close normally with zero transactions and retain the existing chain behaviour.
- The existing schedule-version, winner, reward, invite-reward, and chain-link behaviour remains intact.

### Accurate vote wording

v3 stores weighted votes (`COALESCE(vote_weight_cached, authority_final, 1)`). Therefore “8 classmates” is not always a literal headcount. The merge does not change voting weights. Public copy must show the real tally/quorum and say “quorum reached” or explain trust weight rather than claiming eight individual people when the data does not prove that.

The SEALED moment appears only on the vote response that genuinely reaches quorum, then explains that the confirmed change can enter a later block.

## 10. Rewards and progress claims

- Show the actual base round reward: `1 $PHY` to the winning ticket's handle.
- Show the separate `0.5 $PHY` first-win inviter reward only in the context where it is actually paid.
- Preserve and disclose the existing 10,000 `$PHY` wallet cap; never promise a balance increase when the wallet is already capped.
- Remove mining/board previews that add XP, streak, and difficulty bonuses to the expected payout; `closeRound()` does not pay those amounts.
- Remove “+10 XP per entry” and related league promises unless the underlying accounting is fixed in a separately reviewed task.
- Road progress, user totals, radar values, and landing statistics must come from authoritative queries. No `MOCK_*` data or decorative numbers presented as activity.

## 11. Errors, empty states, and sessions

- No backend response: explain that live data cannot be loaded and offer retry; never substitute samples.
- No campus activity: say nobody has posted and provide a real next action.
- No handle/session: direct the visitor to join/unlock before voting or mining.
- Expired/invalid session: preserve the intended action where practical and explain how to reconnect.
- Empty rounds, zero users, and zero confirmed changes remain visible as real values.
- All writes continue through existing authenticated v3 endpoints and validation guards.

## 12. Documentation and configuration

During implementation, update the documents that describe the merged architecture and current behaviour:

- `README.md` — PHYSI canonical product and PhysiChain source boundary.
- `NODE_GUIDE.md` — current authenticated flow and lowest-ticket winner rule; remove stale open-session/score claims.
- `.env.example` — identify effectively required authentication configuration accurately.
- Root/project agent guidance after the canonical structure changes.
- New `/terms` content — current authentication, transfer/reward behaviour, experimental campus-credit status, no guaranteed value, and no unsupported deletion promise.

Documentation must explicitly prohibit running v2 migrations against the v3 database.

## 13. Verification and acceptance evidence

Implementation is not complete on visual claims alone. Produce all of the following:

### Automated integrity proof

1. A new regression case fails against the old behaviour: an unvoted pending event survives a ticketed block close as `pending`, with no block transaction.
2. A quorum-confirmed event is included once in a subsequent block; `tx_count` and `tx_root` match the included set.
3. Closing another round does not include that event again.
4. Empty blocks still close with zero transactions.
5. The chain remains contiguous and `verifyChain` passes after these cases.
6. Existing API regression suite remains **29/29**, with the new cases added separately or the total updated explicitly.
7. `node scripts/check.mjs` and the production build pass under Node 22.

### Product journey proof

- Create a fresh handle and authenticated session.
- Post a real venue change from Feed and from Road.
- Cast votes through the real endpoint; the quorum-reaching vote produces SEALED.
- Mine a real ticket, allow the local round to close naturally at its real round boundary, and verify the new handle on the public record.
- Confirm no unvoted event receives a green tick through mining.
- Check landing, Feed, Road, Timetable, Mine, Chain, Profile, Join, Terms, and `/live` responses.
- Check `/app/timetable` redirects to Feed and all four main navigation destinations work.

### Visual and resilience proof

- Inspect every generated artwork asset directly.
- Capture phone and desktop renders using an isolated browser/toolchain under `/tmp/opencode`; do not install into or modify `ms-playwright`.
- Verify empty, pending, confirmed, error, and signed-out states.
- Verify reduced-motion/static fallback and readable contrast.
- Confirm no real school name, mock fixture, hard-coded confidence, or unsupported payout copy is rendered.
- Re-read OBD logs after heavy builds/tests and confirm shares continue to be accepted.

### Production gate

After the user approves the merged preview and authorizes publication:

- Deploy through the existing GitHub integration.
- Smoke-test every public route and the join/vote/mining read paths without creating fake production users or votes.
- Confirm `/api/rounds?view=chain&limit=500` remains valid.
- Repoint `physicoin.vercel.app` only after Vercel access is supplied.
- Archive v2 only after the normal address serves the merged product successfully.

## 14. Delivery sequence

1. Add the quorum/block regression proof and fix `closeRound()`.
2. Remove unsupported reward copy and correct quorum wording.
3. Establish PHYSI naming, dark design tokens, navigation, route compatibility, and terms.
4. Build the real-data landing radar.
5. Build the cinematic Road and its adaptive fallbacks, then wire Feed/Road posting and voting.
6. Update documentation and run the full automated/product/visual verification gates.
7. Present the merged preview for user approval.
8. With explicit authorization and required access, publish, switch the normal domain, and archive v2 afterward.

Each stage keeps the existing public engine deployable. No stage requires OBD to stop.
