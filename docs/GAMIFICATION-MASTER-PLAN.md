# PILEHEADS — Gamification master plan

Status: product direction proposed; G1 implementation started. Updated 2026-11-30.
Baseline: main `af64b80ed0ded9613c30bc8d6449e41cd0096585`. This is the cross-product gamification roadmap, not a release or activation declaration. Existing [multiplayer plan](MULTIPLAYER-MASTER-PLAN.md), [game experience plan](GAME-EXPERIENCE-MASTER-PLAN.md) and [private progression contract](PLAYER-PROGRESSION.md) own their domain details. Reconcile rather than duplicate them.

## North star

A physical-first retro comic card-game universe: delightful individual actions, satisfying complete sessions, meaningful voluntary long-term mastery. Let players learn, compete, collect and return with friends. Keep anonymous/local play available. No forced streaks, pay-to-win, fake rewards, paid random rewards, punitive inactivity, dark patterns or surprise public profiles. Use the original deck and existing brand tokens; cosmetic art needs approved source assets. Game feedback must never obstruct SNAP/SLAM or change rules.

## Baseline and coordination

- Existing authoritative Node room API, shared engine/protocol, Neon, Next.js static export and WebSocket/polling transport remain canonical.
- Private opt-in all-human progression v1: 10 XP/eligible round, 50 XP UTC-day cap, 100 XP/level, four achievements from rewarded rounds; server transaction, not client awards. Activation and real-device gates remain separate. Do not silently change v1 rewards or imply bot play earns account XP.
- Player HQ already shows next achievement and a display-only seven-day saved-round goal. No new data collection in G1.
- Existing round receipts, account/history and privacy gates are prerequisites for persisted expansion. Public Quick Play and ranking have independent release gates. Do not split a small queue.
- Open work at baseline includes #286 card-native interrupts, #283 mobile viewport, #270 touch selection, #276 repository hygiene, #271/#257 analytics, #279 privacy, #268 matchmaking recovery, #201 account registration. Coordinate conflicts before each change; don't mix them into this plan. No paid dependency or production configuration change in G1.

## Delivery roadmap (order, not dates)

| Slice | User outcome | Implementation | Acceptance / dependencies |
| --- | --- | --- | --- |
| G1 Identity & progression | Understand what I earned and what comes next | Collectible Player HQ achievement tiles, filters, clear progress and locked states; later earned-result notification | Existing v1 response unchanged; unavailable/loading/error states; mobile/keyboard; no extra requests |
| G2 Game feel & results | Every meaningful move and round feels memorable | Extend committed event feedback, restrained special effects, round result and rematch hierarchy; actual reward delta only when server-confirmed | GE plan owns tabletop; no timing/hidden-card regressions; reduced motion, real-device QA |
| G3 Training Academy | Learn and master mechanics without an account | Short interactive rule scenarios from canonical rules, local optional completion and practice links | Engine-derived scenarios where possible; distinguish local completion from account achievements; no tracking without consent |
| G4 Collections & challenges | Express identity and explore play styles | Versioned achievement definitions, optional personal goals, inventory, equip/unequip, titles and approved cosmetic assets | Server event/ledger design below; ownership checks, safe defaults, privacy/deletion; no real-money economy yet |
| G5 Social play | Find a reason to rematch friends | Private rivalry stats, tournament standings, optional shareable results and friend challenges | Multiplayer plan, consent, blocks, reports, identity and roster integrity; no public exposure by default |
| G6 Competitive Arena | Compete fairly at my skill level | Separate skill rating, ranked league and leaderboard | Stable real-human Quick Play, demonstrated queue supply, calibrated rating, forfeit/reconnect and anti-boosting gates |
| G7 Events & commerce | Optional new goals and self-expression | Seasonal challenges, collectible cosmetic entitlements, physical-deck ownership redemption | Commercial approval, legal/privacy review, measured demand, support/refund and code-abuse handling |

G1 is the lowest-risk first slice and does not depend on activating the private XP pilot. G2/G3 can proceed while multiplayer gates are verified. G4–G7 require explicit technical and product acceptance; avoid implementing speculative infrastructure now.

## Economy and domain contracts

Three distinct numbers: lifetime XP (participation/mastery, nondecreasing), competitive skill rating (ranked results only, may decrease), table tournament points (current competition). No exchange, purchasing rating or using casual XP for matchmaking. Do not set public XP values or league thresholds until playtest distributions are available. Preserve existing v1 earned awards; future tuning is versioned.

For expanded progression, design stable server events from committed authoritative outcomes, not animation callbacks or browser telemetry. Candidate event types: round completed, verified SNAP/SLAM, BURN, DUMP counter, tournament finalized. Validate actor, round, mode, consent and rule version; use an allowlist with no hidden cards, private handles or raw session identifiers. Distinguish bot/practice, private human and public eligible play. Private/practice farming must not yield ranked or real-world value.

Before adding mechanics awards, verify event semantics and durable finalization. Prefer the existing transactional receipt/aggregate pattern or a durable transactional outbox with idempotent settlement if warranted. Uniqueness by source/player/reward version, atomic write or replay-safe settlement, UTC caps where appropriate, immutable achievement unlock dates and explicit corrections. No client reward endpoint, no schema migration on this PR. API evolution additive/versioned; server projections are authoritative. History retention, account deletion, opt-in and withdrawal semantics must remain explicit. No fake backfill of actions from truncated event history.

Cosmetic inventory: grant source, item ID, earned/purchased entitlement, equipped slot, ownership validation, stable fallback. One original playable deck; alternate cosmetic backs must not reveal hidden information or change rules. Avoid new decks, virtual currency, clubs and loot mechanics until demand supports them. Physical codes later need server-side single-use redemption and support workflow.

## Experience standards

Use cream/ink/teal/yellow print-comic language and original approved assets. Prefer real card affordances over notification spam. Show truthful earned vs locked vs unavailable states; a result is useful even when reward settlement is pending. No new prompts before first play. Guest sees optional training; authenticated players see private progress only if available. Clear distinction between account history, local practice and competitive mode. Make every action usable without sound, color alone, hover or motion. No autoplay audio or surprise opt-in.

## Measurement and launch gates

Reuse existing consent-aware GA4 and operational logs; coordinate #271/#257. Do not send hidden cards, account/session tokens or personal identifiers. Analytics consent is distinct from account/history/progression opt-in. Track activation (first eligible game completed / first play started), replay (completed game followed by voluntary rematch), first achievement unlock, optional challenge participation, D1/D7 return only for an appropriate consented cohort, matchmaking wait/completion, error and disconnect rate. Define denominator, eligibility and timeframe before measuring. Treat sparse data as exploratory, not proof of lift. Compare cohorts by mode, device and feature availability. No new telemetry in G1.

Release gates: locked install, typecheck/build and focused tests on changed code; real Android/mobile/desktop visual and human acceptance; real PostgreSQL concurrency before new persisted reward semantics; privacy/authorization/deletion checks; telemetry consent check; rollback by feature gating or revert, no deletion of earned awards. Batch coherent changes into one PR per slice and avoid duplicate CI runs; use existing pipelines. No production activation, price setting or spend without separate evidence and approval.

## Execution checklist

- [x] G0 inspect current main, profile/progression source, docs and open PR list; identify G1 as low-risk.
- [x] G0 document product principles, dependencies, economic boundaries, delivery order and release gates.
- [ ] G1 achievement collection UI and focused browser assertions: implementation in this branch; mark complete only after checks pass and PR merges.
- [ ] G1 verify mobile, empty/locked/unavailable states and keyboard interactions; preserve prior profile tests.
- [ ] G2 reconcile post-game result pipeline with authoritative reward outcome and ongoing game experience PRs.
- [ ] G3 prototype rule scenarios, validate against canonical rules, distinguish local mastery.
- [ ] G4 audit committed events, propose versioned ledger/migration and privacy rules; implement only after acceptance.
- [ ] G5–G7 execute following their dependency and release gates.

Record PR, commit and verification evidence here or the owning roadmap as each slice lands. Never mark production-ready from source inspection alone.

## G2 initial implementation (same PR)

- Compact battle recap displays validated final placement and full-table plays/cards burned, with honest bot/private/public mode label. Practice drills keep their existing summary; malformed or incomplete placement falls back to existing stats. No event-history-derived awards, fake XP, new fetches or gameplay changes.
- Pure recap smoke checks passed in the tool runtime; added repository unit and browser assertions. Full build/browser/real-device verification remains pending. Later G2: authoritative reward delta/unlock settlement and per-player event highlights require audited complete event data and progression activation, not inference from current aggregate or bounded events.

## G2 confirmed round rewards (gated implementation)

- Existing aggregate cannot attribute XP to a specific round. New optional receipt stores exact post-award XP from the successful transactional upsert, not an aggregate diff; capped or history-only rounds have no receipt. No retroactive awards. Receipt follows private history/account deletion. No reward from a client write.
- Apply db/room-round-rewards.sql only after existing progression migration and reviewed grants. The existing room role needs SELECT on the relevant account session, personal history and round receipt columns used by the private lookup; grant only required columns if not already present. Enable PILEHEAD_ROUND_REWARDS_SCHEMA_READY=1 and PILEHEAD_ROUND_REWARDS_ENABLED=1 only after disposable PostgreSQL and staging acceptance; existing progression flags also required. Disable reward flag to roll back presentation/new receipt writes without affecting XP. No migration or flags applied here.
- Private same-origin history-status uses both seat and account authentication and current completed round; no receipt/unknown/unavailable means no reward banner, not zero XP. No request on bot/local play or gated-off rooms. A re-opened result may display the same earned reward without earning it again. Historical totals are explicitly labeled after this round.
- Added SQL contract/unit assertions and disposable PostgreSQL test (atomic receipt, cap, replay, identity isolation, receipt/account cascade). Full CI, actual role grants, concurrency with simultaneous different rounds and real-device visual acceptance remain required before activation.

## G3 Training Academy initial implementation

- Reuses the three deterministic, engine-validated SNAP, SLAM and Counter DUMP scenarios. The learner earns one local mastery stamp after a matching committed seat-0 event with move number greater than the drill baseline. Counter-pass, bot actions and merely starting a drill do not count. A successful practice remains learned even if the player subsequently undoes a move. No new account or analytics data.
- Optional versioned device storage holds only the three known lesson IDs, tolerates malformed/blocked storage, and never modifies a saved normal match. No XP, competitive benefits or online synchronization. Existing drill selector, offline functionality, replay and first-move pacing preserved.
- Added structured lesson cards, completion meter, success feedback and Academy return shortcut. Unit and focused browser assertions added; browser/build acceptance pending. Additional action-card and core-mechanic lessons remain a later G3 slice; do not imply all mechanics are covered.

### G3 expanded action-card curriculum
All six action cards plus SNAP, SLAM and Counter DUMP are now represented by nine deterministic engine scenarios. SKIP uses three seats (not an illegal two-player SKIP); the DUMP lesson avoids offering a bot counter. A stamp requires the matching committed learner action, not merely a generic play. The existing v1 local completion data is additive; prior stamps survive. All nine scenarios executed against the actual repository engine in an isolated JS runtime, including card conservation and completion detection. Full browser acceptance remains pending.

## G4–G5 low-risk product increments
- Device player card: existing approved character illustrations and four private titles, unlocked by 0/1/3/9 Academy stamps. Equipping is explicit, storage is optional and resettable, invalid/locked choices fall back to defaults. Device-only preview in Player HQ, no online identity claim, commerce, public visibility or gameplay effects. Account earned title is separately derived from the verified v1 achievement response; not a rank.
- Optional personal challenge selector: three rolling seven-day goals computed exclusively from the existing 50-row saved-round sample; future/old records excluded, no XP, deadline pressure, new data or persistence. Existing default remains three saved rounds.
- Friends/clubs use existing gated panels and explicit general-play share action; no private identifiers, automatic invitations, social graph changes or fake rivalries. Full persistent social scoring still depends on approved consent and membership design.
- Pure identity/goal smoke checks passed in tool runtime; added repository unit/browser assertions. Public cosmetic inventory, account synchronization, and paid unlocks are deliberately not activated.

## G5 tournament finale and G6 competitive candidate
- Completed, fully tracked fixed-length tournament shows a personal champion/shared-rank/placement summary, first-out count and cumulative table points. Explicit tournament sharing includes only own placement, player/round counts and a public play link; no room, names, account, hidden cards or automatic posting. Incomplete legacy standings do not get the new finale/share.
- G6 adds a standalone versioned 1v1 Elo candidate (1000 start, K=32, zero-sum integer settlement, symmetric rounding and bounds), plus strict complete-public-ranked tournament input validation. 363 synthetic pair/score combinations passed symmetry/zero-sum checks. No ranked runtime, public UI, ratings table, matchmaking fragmentation or fabricated league population. Before integration, use locked server records, durable unique tournament ledger, calibration with real playtests, explicit ranked consent, withdrawal and abuse policy, and public-match acceptance. The current three-round Quick Play format is only a candidate, not an activated ranked ladder.
- Production reward activation remains blocked on integrating the operator-managed settings and verifying least-privilege access. The current environment-only reward flags are suitable for unmanaged previews, not managed production. No migration or activation attempted in production.
- Reconciled current main's pile-native controls and Academy deep link; no revert of ongoing UX work.

### Integration correction
The full browser workflow previously timed out on the first offline move. Source inspection identified CenterBoard forwarding its click event to playSelected(target?), producing an invalid target on ordinary cards. The pile play button now calls the action with zero arguments, and the offline regression explicitly exercises the pile control and checks the move commits. Full browser rerun remains required.

### Acceptance expansion
Existing browser scenarios now cover all nine actual engine actions, counter-pass exclusion, local mastery persistence, normal-save isolation, unlocked cosmetic selection/reload/reset and the existing profile goal selector. These are assertions added to the existing workflow, not a new paid pipeline. Browser execution and real-device visual review remain release gates. G7 paid/seasonal activation remains intentionally out of scope until actual population, privacy, commercial and operator readiness are established; do not create fake events or paid rewards.

## G4 anonymous bot-match trophies
- Opt-in device-only collection of six one-time milestones: first-out, SNAP, SLAM, BURN, Counter DUMP and clean first-out. Only actual newly committed local moves and completed normal bot matches count; no drill, resume/backfill, account, ranking, telemetry, timestamp or game identifier in stored trophies. Idempotent set of known IDs; reset clears and disables; blocked storage never prevents gameplay. Learned moves remain earned after local Undo. New earned IDs in the current session can appear at the result; no fake account reward.
- Added pure tests using canonical engine scenarios and browser opt-in/reset and drill-exclusion assertions. This is separate from future durable server-side mechanic achievements and does not expand account progression consent.

## Public discovery and release handoff
- Academy entry points now exist on homepage play paths, how-to-play, strategy and Player HQ. Direct /play#practice-drills opens the existing panel; anonymous play and first-game CTA remain unchanged. Closed Academy summary exposes progress without opening another modal.
- Release order: (1) merge only after current integration checks and visual inspection; (2) keep local features independent of account activation; (3) resolve managed production reward setting and least-privilege review before enabling receipts; (4) verify live real-human matchmaking and consent before durable mechanic/club/ranked settlement; (5) introduce paid cosmetics or physical-deck redemption only with approved commercial/QR strategy, legal review and tested ownership/refunds. Never call a candidate scoring module or an unactivated feature a live product.
