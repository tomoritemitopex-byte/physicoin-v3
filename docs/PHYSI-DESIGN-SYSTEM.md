# PHYSI Design System

Canonical design reference for the PHYSI dark shell (app `physicoin-v3`). This document records what is actually built: original assets only, the dark semantic palette, the type scale, spacing rules, campus time, the screen inventory, and the SSR / reduced-motion / static-fallback contract.

## Asset provenance

All visual assets are original SVG/CSS only. No Candy Crush assets, no third-party game art, no extracted or traced graphics. Road art (`RoadStatic`, `CampusCanvas`), icons (`AppNav`), and decorative gradients are hand-authored in this repo.

## Palette

Dark semantic tokens (`app/globals.css`, `:root`):

| Token | Value | Role |
|---|---|---|
| `--physi-bg` / page | `#05070a` | Page background |
| `--physi-surface` | `#0b1118` | Base surface (card, panel) |
| `--physi-surface-2` | `#101923` | Secondary surface / console zones |
| `--physi-elevated` | `#172330` | Elevated surface |
| `--physi-border` | `#2b4050` | Borders, rules |
| `--physi-text` | `#edf7f6` | Body text |
| `--physi-muted` | `#a9bbc4` | Muted / secondary text |
| `--physi-cyan` | `#55d6ff` | Cyan (accent, focus) |
| `--physi-lime` | `#b8f345` | Lime (active state, seal) |
| `--physi-amber` | `#ffc857` | Amber |
| `--physi-red` | `#ff6b57` | Red (error, destructive) |
| `--physi-focus` | `#55d6ff` | Focus ring |

Legacy aliases (`paper`, `paper-2`, `ink`, `ink-2`, `muted`, `line`, `lime`, `coral`, `blue`, `yellow`, `green`, `brick`, `sky`, `accent`, `forest`) are preserved in `globals.css` and mapped to the same dark tokens in `tailwind.config.ts` so untouched secondary routes resolve through the dark shell without reverting to light surfaces. No `bg-white`, `bg-paper`, or transparent text is forced globally.

## Typography

Loaded via `next/font/google` in `app/layout.tsx` and exposed as CSS variables `--font-display`, `--font-ui`, `--font-mono`:

| Use | Face | CSS variable | Tailwind |
|---|---|---|---|
| Display / headings | Inter | `--font-display` | `font-display` |
| UI / body | Space Grotesk | `--font-ui` | `font-ui` |
| Mono / code, ticket hashes | Space Mono | `--font-mono` | `font-mono` |

Body is readable at 15px+. Kickers use mono 11px, uppercase, wide tracking. Contrast is kept independent of opacity; pending states are never muted into illegibility.

## Spacing

- Touch targets: minimum `min-w-[44px] min-h-[44px]` on every interactive tab/button (AppNav desktop header and mobile bottom nav).
- Body text: 15px+, line-height ~1.55.
- Calm rounded panels (`--radius: 8px`), layered depth via 3px borders and brutalist drop shadows (`5px 5px 0`, `3px 3px 0`).
- Responsive type, no horizontal overflow at 390×844 phone and 1440×1000 desktop.

## Campus time

All campus-facing times and deadlines are expressed in **Africa/Lagos** local time. Round boundaries (`ROUND_SECS = 120`) and round displays derive from server time; the UI never invents a timezone.

## Screen inventory

Recorded per Task 5. Each screen is `styled`, `compatible`, or `focused-exception`. No unreviewed light page.

| Screen / component | Status | Notes |
|---|---|---|
| `app/page` (landing) | styled | Doors: Road, Feed, Timetable(schedule), Chain(rounds); `/live` CTA |
| `app/join` | styled | Create a handle, password enrollment |
| `app/terms` | styled | Static Terms, no DB requirement |
| `app/live` | focused-exception | Public read-only chain view; not campus scenery |
| `app/app/layout` | styled | Dark shell, AppNav, footer advisory line, `/terms` link |
| `app/app/page` (Feed) | styled | `/app` Feed |
| `app/app/schedule` | styled | Timetable posts |
| `app/app/messages` | compatible | Shared tokens |
| `app/app/admin` | compatible | Shared tokens |
| `app/app/admin/creator` | compatible | Shared tokens |
| `app/app/admin/telemetry` | compatible | Shared tokens |
| `app/app/board` | styled | Compatibility page, independent offline caches untouched |
| `app/app/profile` | styled | Wallet, handle, sync of local UI cache |
| `app/app/game` | compatible | Shared tokens |
| `app/app/rounds` | styled | Chain door |
| `app/app/mining` | styled | Reward-truth presentation only |
| `app/app/roadmap` | styled | Road |
| `app/app/timetable` | styled | Redirect to `/app`, no data access |
| Road: `RoadStatic` | styled | SSR road SVG |
| Road: `RoadClient` | styled | CC overlay |
| Road: `CampusCanvas` | styled | Canvas road art |
| Road: `QuizPost` | styled | Posting + ticket outcomes |
| Road: `LiveVote` | styled | Quorum wording, SEALED moment |
| Road: `Countdown` | styled | Round countdown |
| `components/ui/AppNav` | styled | Four doors, exact-match active, 44px targets |
| `components/live/LiveChain` | focused-exception | Powers `/live` |

Primary landing, Join, Feed, Road, Mine, Profile, Terms, Timetable, Chain are `styled`; `/live` is `focused-exception`; admin/game/messages are at least `compatible`.

## SSR / reduced-motion / static fallback contract

- **SSR road path in view-source:** `RoadStatic` must stay free of `"use client"` so the rendered `<path>` elements appear in view-source / static HTML. `RoadStatic` is rendered by the server shell; `RoadClient` is the client overlay (building nodes, panels, feed). Shared geometry lives in `components/road/roadGeometry.ts` — node positions are never duplicated.
- **Reduced motion:** `prefers-reduced-motion: reduce` disables animations, marquee, pulse, and smooth-scroll (`scroll-behavior: auto`), while preserving immediate state changes. The marquee track animation is cancelled; `mine-bounce`, `seal-pop`, `road-dash` run once or not at all.
- **Static illustrated fallback:** Low-power devices get a static illustrated fallback (no animated road, no marquee, no pulse). Fallback is illustrative only — it never fabricates counts, balances, round state, or cached data. No service worker, no offline event queue, no fabricated fallback cache.
- Live data can fail; routes answer honestly (`ok:false`, empty feeds) rather than inventing sample data.

## Truth constraints

- **No invented counts:** no `8 classmates`, no "eight individuals", no progress percentages unless the calculation and source are disclosed. Weighted quorum wording says real yes/no weights and "quorum reached" (`COALESCE(vote_weight_cached, authority_final, 1)`).
- **No school identity:** no school name, logo, crest, or institution-derived identity anywhere in the product or docs. PHYSI is not official university communication.
- **Road completion:** Cinematic Road completion is marked only after Plan 2 passes. This document does not imply the cinematic campus is finished in Plan 1; completion is referenced after Plan 2 verification.

## Reward presentation (Mine screen)

Visible copy states exactly: if the ticket is lowest and reward eligibility is met, the round pays **1 $PHY** to the handle; wallet cap **10,000 $PHY**; invited first win pays a separate **0.5 $PHY** to the inviter when actually paid; no XP, streak, difficulty, bar, or session bonus; submitting a ticket does not mean winning. `accepted_proofs`, `total_rewards`, `rounds_won`, `best_score` are factual receipts only.

## The Moving House — brand rule (2026)

**Nothing is ever flat.** No paper surfaces. No cards sitting on a page. Every surface, number, seal, coin and block must sit in a layered space with depth, light and shadow.

- **One world:** the far plane, key light, horizon and grid floor persist across landing, join and the four doors. Road is a path, Feed is a hall, Mine is a vault, Profile is your room. Door changes are a camera flight; deep links and back buttons still land on the right place.
- **Depth:** every panel is a suspended holo-panel, not a sheet. Use layered gradients, inner edge light, soft ambient shadow and a coloured glow. Never use cream paper backgrounds or hard letterpress drop shadows.
- **Palette:** void `#05070D`, deep panel `#0B1424`, ice text `#E8F6FF`, steel muted `#8CA3BF`, ion cyan `#2EE6FF`, violet `#A99BFF`, amber `#FFB454`, mint `#67F5C6`. Cyan on void is for light and action; body text uses ice or steel. Buttons use dark text on cyan.
- **Type:** Syne for display, Space Grotesk for UI, IBM Plex Mono for numbers and labels. One system only.
- **Numbers are objects:** round, bar, entries, cap and burn get size, depth, glow and their own shape. No dashboard tables or divide-y lists. Lists become floating chips or numbered objects.
- **Physical actions:** a vote is a weight that drops into the ledger and moves the quorum bar with the real weight returned by `/api/verify`. Mining is a press that turns the block solid and seats its seal with the real response from `/api/mining`. Empty and no-wallet states stay honest.
- **Motion:** only `transform` and `opacity` animate. Pointer and scroll parallax are capped and smooth. Under `prefers-reduced-motion: reduce`, the same depth layout stays still; the camera flight, grid drift, coin spin, block turn, vote drop and hover rise do not run.
- **Access:** pointer tilt is never the only way to use a control; all doors keep 44px targets, exact labels, readable contrast and no horizontal overflow at 390px. Four doors only: Road, Feed, Mine, Profile.

## Simple to look at, deep to use (2027 direction)

**Calm surface, deep touch.** A screen reads in one glance; the depth answers the hand.

- **One face for the brand: the sealed ion.** A glowing ion dot held inside a ring drawn like a wax seal. Inline SVG only (`Seal.svelte`). It works at 32px as the favicon/app icon and at hero size. It is the landing hero mark, the icon, the coin face and the block seal.
- **One warm colour, and it means money.** Void and holo panels stay. Icy cyan and violet carry light, structure, states and focus. Warm gold is used only for value: `$PHY` balances, rewards, the cap, the burn fee and the seal. Gold is never decoration, so a user can read gold as money everywhere.
- **Fewer things on the surface.** Short, plain labels. Four doors only: Road, Feed, Mine, Profile. No extra nav items. Every check stays honest and visible.
- **Depth on touch.** The block turns and seals, the coin spins, the vote weight drops, layers shift on scroll and pointer, and door changes fly the camera. All of it stays, with `prefers-reduced-motion: reduce` keeping the same layout still.
