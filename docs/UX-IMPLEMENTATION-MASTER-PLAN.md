# PILEHEADS — End-to-end UX implementation and acceptance

Status: implementation started, **not release acceptance**. Baseline: main 84a788d058ed9424cf7868d4379e6f237c5cb77e (post-match friendship requests, #338). This is the coordination ledger for the approved 200-point UX review, not a competing roadmap. The source code and existing issue/acceptance evidence take priority over historical plans. Verify each requirement before rewriting an existing feature.

## Guardrails
- Web-first, official illustrated 58-card 5 DOWN deck; no balance/rules changes, hidden-information leaks, secondary engine or alternate deck.
- Server commits before visual motion; never delay or replay SNAP/SLAM, DUMP or any unknown-result move. Preserve explicit ready consent and private history consent. Friendship consent covers eligible future shared results only.
- Keep current brand, Next/React/TypeScript, Neon and Vercel; reuse shared UI, engine and protocol. No new paid infrastructure, analytics, public feature activation, checkout or external messages.
- Mobile-first, keyboard and reduced-motion support. Guest play stays frictionless.
- Batch related work; one consolidated validation per runtime slice. No manually created preview environment. Do not merge or deploy an unverified candidate. Verify exact production deployment and physical devices after release.
- Statuses: existing (source evidence only), candidate (changed, not fully verified), verified (exact-SHA checks), physical acceptance, released, blocked. Never mark a requirement complete just because code exists or historical CI passed.

## Coordination
- [Game Experience](GAME-EXPERIENCE-MASTER-PLAN.md) owns tabletop and presentation; GE-00–GE-09.
- [Simulator plan](SIMULATOR-MASTER-PLAN.md) owns reliability and ordered release evidence; S01–S12, #65–72, #103, #137–139.
- [Multiplayer plan](MULTIPLAYER-MASTER-PLAN.md) owns room protocol, identities, scoring, social and progression.
- [SEO plan](SEO-IMPLEMENTATION-PLAN.md) owns acquisition, index and existing consent-safe funnel.
- [PWA plan](PWA-IMPLEMENTATION-PLAN.md), #173, owns install/offline acceptance. Commerce #172 owns commercial launch; no activation from this plan.
- [Physical acceptance](GE09-PHYSICAL-ACCEPTANCE.md) and [public launch](PUBLIC-LAUNCH-ACCEPTANCE.md) remain independent gates.

## Work packages and acceptance contracts
| WP | UX IDs | Deliverable and acceptance | State |
| --- | --- | --- | --- |
| 00 Baseline | 001–010 | Route/state inventory, deployment flags, 320/390/768/1440px screenshots, shared controls and error/loading/empty/success conventions, baseline measurements | Source review; live browser and device evidence open |
| 01 Navigation | 011–018 | Returning player resumes without hunting; deep links preserve destination; shared HUD; friends discoverable; scene navigation respects keyboard and motion | Candidate: direct Friends navigation and Quick Play destination; homepage resume implemented; active invitations open |
| 02 Lobby & learning | 019–035 | One primary action per mode; guest quick bot game one click; advanced table options disclosed; save protection; guidance on actual moves, drills preserve save; first-round next action | Existing guided start and academy; candidate save guard, resume and invalid-invite feedback; visual hierarchy and first-use testing open |
| 03 Input & table | 036–056 | Tap/select/sweep/drag exact legal groups, all selected cards rise, blocked moves understandable, active stage and rule clear, large hands and 2–5 seats fit, keyboard equivalent, pile and opponents inspectable | Existing card-level action and group/bridge source; candidate pickup access, reset/guard and persisted sort; visual and touch acceptance open |
| 04 Motion & special actions | 057–075 | RESET, GHOST, 5 DOWN, SKIP (multiple), BURN, DUMP, counter, SNAP, SLAM; actor/opponent/bot, full/reduced motion, delay; no concealed information, blocked input or rule timing changes; sound/haptics optional | Existing event-based presentation; candidate target/counter copy; physical motion QA and timing evidence open |
| 05 Private rooms & recovery | 076–088, 101–112 | Saved nickname, create/share/join link, fallback code, joined/ready/connection status, fill seats, arrange while waiting, invalid/full/expired errors, host departure, reconnect/reload/network switch/background, idempotent commands | Existing room protocol, setup status, reconnect and polling; candidate invitation recovery and waiting copy; capacity changes/host handoff/auto start require protocol and consent review |
| 06 Matchmaking & auth | 089–100, 113–117 | Sign in without losing intended mode, no duplicate ticket, ready check, cancel/decline, assignment recovery, timeout/closed fallback, moderation; no bots masquerading as humans | Existing queue and ready check; candidate allowlisted same-tab sign-in return and fallback; real OAuth and queue lifecycle acceptance open |
| 07 Identity & friends | 118–126, 130–135 | One understandable identity; profile navigation; add/accept via private link or eligible result, explicit friendship-sharing consent, sign-in fallback, challenge and accept, removal/block and data semantics | Existing FriendsHub, result requests (#338), consent and challenges; candidate discovery, disabled-state fallback, account request timeouts and focus; end-to-end signed-in device evidence open |
| 08 Rivalry data | 127–129, 133–135, 151–158 | Correct head-to-head placements, history, streaks, progress, empty state; distinguish private history, all-human eligible results and bots; no double-count or silent backfill | Existing score/history APIs; audit and data acceptance open; do not add new stats until verified source and semantics |
| 09 Results & tournaments | 136–150 | Outcome, rankings, cumulative points, next round readiness, same-room replay, final podium and explicit exit/withdraw, rivalry delta/share | Existing results/rematch/standings; candidate contextual return, final card beat and natural document-scroll result scene; completed tournament replay and device acceptance open |
| 10 Commercial | 159–169 | Authentic 58-card assets, truthful stock/release state, working waitlist with confirmation and errors, noninterruptive deck discovery; test checkout only; future extras separately approved | Existing prelaunch shop; candidate waitlist confirmation/error/retry and duplicate request protection; commerce activation blocked by #172 and owner decisions |
| 11 Device & accessibility | 170–188 | Physical Android Chrome/iOS Safari, desktop/tablet, portrait/landscape, safe areas, virtual keyboard, focus/escape, screen reader, contrast, motion, optional PWA/offline, noninterruptive consent/settings | Existing browser assertions; candidate modal keyboard coverage; physical and accessibility evidence open |
| 12 Integrated QA & release | 189–200 | Engine/protocol/integration/browser checks, visual regression, performance/long sessions, permissions/privacy, SEO, candidate build, production smoke, real playtest | Browser regression additions; exact candidate CI/physical acceptance open |

### Candidate 01: journey foundations
- Direct Friends & rivals navigation (including signed-out and feature-disabled states) and a stable section target for both profile implementations; no feature flag bypass.
- Quick Play sign-in returns to the lobby using a fixed allowlisted destination and expiring same-tab session intent. No arbitrary redirect, auth token, auto-queue or external message. Failed callback clears intent. Pending friend invitation takes precedence.
- Direct homepage Quick Play links instead of a legacy redirect; closed/expired queue offers explicit solo/friends alternatives.
- Resume an unfinished bot game from any mode, explicit confirmation before replacing it, cancel preserves the snapshot; drills remain isolated. Malformed invitation routes to recoverable Friends form.
- Persist hand sorting; reset selection/swap/DUMP state between tables, guard busy moves, make voluntary pickup available even with a legal selection, clarify setup/DUMP instructions. No engine changes.
- Regression scenarios in tests/stack-next-browser.cjs: public launch invalid invitation and save cancellation, cross-mode resume, Friends link, queue fallback, same-tab callback with mocked account status, failed callback, feature-disabled friends state, shared navigation, intentional replace.

### Candidate 02: journey recovery and terminal presentation
- Lightweight home resume hint, full engine validation on the game route; no engine bundle added to the home page. Contextual return from results, clear inspection state, and direct friendship navigation.
- Account and guest request timeouts, older-browser abort compatibility, updated account nickname, friend invitation focus and personal/shared history distinction.
- Waitlist status recovery, explicit confirmation guidance and mutation lock. Feature stays gated; no live checkout or unsolicited email.
- Public committed BURN face before ash flight, short terminal card beat only on a fresh contiguous final move; immediate authoritative engine/server state, reduced-motion and hydration bypass. Results flow with the page instead of clipping inside the table. Existing regression geometry updated to assert no nested scroll; physical and two-device visual evidence still required.
- Prior candidate 9026e7e9: all four CI workflows passed. Candidate 3ca6f630: fast, security and social capture passed; full browser result pending when this ledger was updated. No production merge yet.

### Candidate 03: remaining journey polish
- Correct legacy result centering at the source: previous browser evidence showed a static result translated offscreen by exactly half its width and height. Reset inline geometry and global style; keep real share click and geometry tests.
- Private room recovery: read-only refresh, interrupted HTTP status, room-full/invalid-code copy and contextual return after tournament withdrawal. No unknown mutation replay.
- Academy: recommend the next unmastered lesson. Rivalry: filter loaded opponents, distinguish zero streak, recover from empty search. Quick Play: alternatives on failed availability/recovery requests.
- Automated evidence for f293261: fast, security and social capture passed; full browser acceptance failed due to legacy result translation (x=-175 at 390px width). No merge/deploy. New candidate must pass checks.

## Acceptance suite
1. New visitor: home → guided solo → first valid move → complete → rematch.
2. Returning visitor: saved game from any lobby mode → cancel replacement → resume exactly; intentional replacement.
3. Host: create room → native share/copy → joined/ready → start; guest link or code.
4. Invalid/full/expired invitation: understandable error → corrective action; no duplicate seat.
5. Quick Play: sign-in intent → authorized idle → search → offer → accept/decline → recovery; failed login, closed queue, timeout/cancel.
6. Social: signed-in friend invite → explicit accept → challenge → eligible round → score → replay; signed-out, disabled feature and deletion cases.
7. Tournament: every round and total, winner starts next, all ready, completion, withdrawal and next tournament path.
8. Connection: two physical devices, reload, lock screen/background, Wi-Fi/cellular change, WS fallback and revision conflict; unknown mutation not replayed.
9. Table: all official action cards and interrupt combinations, legal and illegal groups, multi-card drag, blind flip, bridge, optional take; 2–5 seats and large hands.
10. Accessibility: keyboard focus/escape, touch targets, screen reader announcements, reduced motion, contrast, 320/390/768/1440px.
11. Physical deck: truthful shop, deck gallery, consented waitlist, success/failure; checkout blocked for real payments.
12. Account: sign-in, preferences, optional history consent, guest migration, sign-out/delete and shared data cleanup.

## Quality targets (proposed, not achieved measurements)
- Local quick start and room creation with saved defaults: one primary click after selecting the mode; no mandatory account for private or solo play.
- Local visible response target ≤100 ms; first local play target ≤5 s on representative device, measured rather than assumed. Interactive targets generally ≥44 CSS px where practical; no essential control obscured.
- Zero critical defects, invisible failures, unauthorized disclosure or unrecoverable error states; validate each critical journey.
- Measure existing consented funnel only: entry, mode, game start, first move, completion, rematch, friend connection, return. Do not invent analytics or expose private identifiers.
- Do not require a physical commercial launch or P2 enhancements before a scoped online launch if the existing release gates pass.

## Verification commands
Use existing package scripts and existing CI budgets:
- npm test; npm run test:integrated; npm run test:engine-parity
- npm run typecheck --prefix apps/web; npm run build
- STACK_ACCEPTANCE_SCENARIO=launch npm run test:web
- STACK_ACCEPTANCE_SCENARIO=accountJourney npm run test:web
- STACK_ACCEPTANCE_SCENARIO=unifiedNavigation npm run test:web
- STACK_ACCEPTANCE_SCENARIO=matchmakingLobby npm run test:web
- STACK_ACCEPTANCE_SCENARIO=round npm run test:web
- Full browser suite once at integration gate. Run focused tests only when useful; use consolidated existing workflow rather than duplicate runs.
- Exact deployed candidate smoke, two real devices and human comprehension acceptance are separate from mocks/automation.

## Decision log / open approvals
- Room auto-start and capacity editing after creation are proposed, not approved rule/protocol changes; retain explicit ready/start until verified and agreed.
- Preserve optional personal history; automatic shared scores only under existing friendship consent and eligible games.
- No new commercial activation, paid dependency, ranking or rule changes.
- This session has GitHub source/commit access but no usable interactive browser or local repository network. Candidate source changes and test syntax can be inspected; do not infer build, visual, physical or live acceptance.
