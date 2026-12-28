# PILEHEADS

**A physical-first card game, brought to life in the browser.**

PILEHEADS is a 58-card shedding game for 2–5 players inspired by the traditional card game Shithead (also known as Palace). This edition combines a custom illustrated deck, fast tactical interruptions, bot opponents and private online multiplayer. The browser experience is built to feel like playing with real cards, while the rules engine remains the source of truth.

[**Play online**](https://pileheads.com/play) · [**See the deck gallery**](https://pileheads.com/deck) · [**Read the engineering case study**](docs/CASE-STUDY.md)

> **Project status:** Active product/playtest project, not a commercial release. Hosted demo availability and real-device multiplayer acceptance must be verified separately from automated tests. The canonical playtest is hosted on Vercel at pileheads.com. Historical hosting tools are retained for reference, not active deployment.

![PILEHEADS illustrated card faces, arranged as a 4 × 4 deck sprite sheet](dist/pilehead/assets/stack-characters.webp)

*One of PILEHEADS's selectable deck designs. These are actual project card assets, not a screenshot of the game UI.*

## The game

Every player starts with three hidden cards, three face-up cards and three in hand. Play cards onto the central pile, draw from the stock, work through your remaining layers and avoid being the last player left.

The 58-card deck has 40 number cards (1–10, four of each, including 5 DOWN) and 18 action cards: RESET, GHOST, SKIP and BURN (four each), plus DUMP (two). Play 5 only when numerically legal; the next number must be 1–5. Omit the four SKIP cards in two-player games. **SNAP** lets players immediately play a matching card just drawn from the stock; **SLAM** rewards completing four of a kind, including out-of-turn interruptions. DUMP lets you send the existing pile to a chosen opponent. A configurable **Final Duel** rule can accelerate two-player endgames and is off by default.

### Ways to play

- **React tabletop:** the canonical Next.js/TypeScript interface with event-driven motion and responsive presentation.
- **Private multiplayer:** 2–5 seats, with supported human/bot combinations, private hand information, reconnect and same-room rematches.
- **Official playtest kit:** [printable rules and facilitator materials](dist/pilehead/playtest.html), deck gallery, printable cards and local-only playtest feedback.
- **Game balance lab:** deterministic simulations for exploring rules and endgame behavior.

## Why it's an engineering project

| Area | Implementation |
| --- | --- |
| **Game engine** | Shared deterministic JavaScript engine, validated moves, bots and reproducible simulations |
| **Client** | Next.js 16, React 19 and TypeScript tabletop |
| **Multiplayer** | Server-authoritative room API, revision-based concurrency control and private player views |
| **Real-time** | Authenticated WebSocket room updates and reactions, with HTTP polling fallback |
| **Persistence** | Neon PostgreSQL for rooms, seats and session state |
| **Deployment** | Vercel static Next.js export and same-origin Node.js 26 HTTP/WebSocket functions |
| **Quality** | Automated engine, rules, multiplayer, privacy, responsive/browser and deployment regression checks |

**A key design constraint:** animations cannot change game outcomes. Card moves are committed by the engine or server first; visual effects render the resulting events. This matters particularly for time-sensitive SNAP and SLAM interactions.

Read the [architecture overview](docs/ARCHITECTURE.md), [engineering case study](docs/CASE-STUDY.md) and [playtest rules](docs/pilehead-design.md).

**Current milestone:** [Game Experience & Reliability execution plan](docs/SIMULATOR-MASTER-PLAN.md). Existing launch and physical-device gates remain open until verified.

## Run locally

**Requirements:** Node.js 26 and npm.

```bash
git clone https://github.com/CartShift/pileheads.git
cd pileheads
npm ci
npm test
npm run build
node scripts/render-server.cjs
```

Open `http://localhost:10000/play` for the game. Local bot play does **not** require database credentials. Hosted/private rooms do.

For independent React UI development:

```bash
npm ci --prefix apps/web
npm run dev --prefix apps/web
```

See [`apps/web/README.md`](apps/web/README.md) for the local API origin setup, and [`docs/vercel-hosting.md`](docs/vercel-hosting.md) for canonical hosting configuration. **Never commit `PILEHEAD_DATABASE_URL` or other credentials.**

## Repository guide

```text
apps/web/                  Next.js + TypeScript tabletop
packages/game-engine/      Canonical rules, bots, local snapshots and shared types
packages/game-protocol/    Shared seat-redacted multiplayer DTOs (types only)
dist/pilehead/             Original cards, generated browser engine, rules and lab
api/pilehead.js            Authoritative online room commands and state
scripts/render-server.cjs  Single-origin Node server
scripts/realtime-hub.cjs   WebSocket room updates
api/pilehead/live.mjs      Vercel WebSocket entry point
scripts/smoke-live.cjs     Deployed multiplayer acceptance
scripts/                   Build, production probes and simulations
tests/                     Engine, privacy, UX and integration regressions
docs/                      Rules, architecture, experiments and release notes
render.yaml                Historical hosting blueprint (inactive path)
```

The `dist/pilehead/` directory contains **maintained source code**, despite its historical name. Build output goes into the ignored `vercel-static/` folder. Existing `/pilehead/` and `/stack` URLs, internal identifiers and asset paths are retained for compatibility. PILEHEADS is the sole product name; see [naming policy](docs/PILEHEADS-REBRAND.md).

## Product roadmap — web experience first

The active milestone is [Game Experience 4.0](docs/GAME-EXPERIENCE-MASTER-PLAN.md): polish the web tabletop, verify real-device gameplay and resolve deployment blockers before starting native app implementation. The [multiplayer master plan](docs/MULTIPLAYER-MASTER-PLAN.md) owns subsequent tournament and competitive expansion.

## SEO & organic growth roadmap

[SEO Foundation & Organic Growth implementation plan](docs/SEO-IMPLEMENTATION-PLAN.md): technical search foundations, public content, consent-safe measurement, physical deck discovery and evidence-based growth. Commercial activation remains subject to [#172](https://github.com/CartShift/pileheads/issues/172); indexing, performance and live acceptance are independently verified.

## Mobile roadmap

[PWA implementation and acceptance plan](docs/PWA-IMPLEMENTATION-PLAN.md): installable web foundation, then opt-in offline bots. Preview-only until acceptance.

See [Mobile & cross-platform implementation plan](docs/MOBILE-IMPLEMENTATION-PLAN.md) and [shared game engine](packages/game-engine/README.md). Android/iOS are planned; no native app is released yet.

## Development and verification

```bash
npm test                            # Project regression suite
npm run test:engine-parity          # Explicit comparison to pre-extraction Git baseline
npm run build                       # Next static export and shared assets
npm run typecheck --prefix apps/web # React TypeScript check
npm run simulate -- 120 4 20261113  # Reproducible bot simulation
```

GitHub Actions additionally exercises browser interactions and integrated HTTP/WebSocket scenarios. **Passing automated checks does not mean a live deployment, accessibility audit or two-device physical playtest has passed.** See the [release runbook](docs/stack-motion-ux-release.md).

## About the project

The game draws on a traditional rules family; we do not claim to have invented its underlying mechanics. See the [originality audit](docs/ORIGINALITY_AUDIT.md) and [brand positioning](docs/BRAND_POSITIONING.md).

PILEHEADS is an independent game-design and full-stack product-development project by [Yotam](https://github.com/yotamon), exploring how physical game mechanics translate into intuitive, fair and expressive digital multiplayer experiences.

For the product story, technical decisions and trade-offs, start with the [case study](docs/CASE-STUDY.md). For the public repository, review the [publication checklist](docs/PUBLIC-RELEASE-CHECKLIST.md).

**Code and artwork licensing:** No open-source license is currently granted. Unless stated otherwise, all rights are reserved.

### Counter Dump

When a player uses DUMP on an active rival who already has a playable DUMP (in hand, or face up once their hand and the stock are empty), the recipient can immediately spend it to return only the transferred pile cards to the original attacker and take the next turn. Both DUMP cards are spent. Choosing **Keep cards** instead preserves the ordinary attacker's repeat turn. The optional Final Duel rule burns the visible top card only once, on the original pickup.
