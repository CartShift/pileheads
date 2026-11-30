# PILEHEADS Game Experience 5.0

Status: integrated source candidate; not visually accepted. Base source: c1762a32d04b985b971baca409d2b46859d94c2c.
This is the next experience milestone, not a rewrite of Game Experience 4.0,
Pile City, Simulator Experience 2.0 or Scene Motion. Reuse those documents,
existing tests, art and presentation modules; avoid parallel replacement engines.
The product goal is an authored commercial game experience in a browser.

## Invariants

- Original deck faces, logo, rules, authoritative server/room protocol, legal
  moves and interrupt opportunities stay intact.
- Keep existing Next/React/CSS/WAAPI/Motion presentation. Canvas only if a
  measured effect bottleneck justifies it; no paid services or new dependencies.
- Mobile-first, real card geometry and accessible alternatives to drag.
- No permanent action bar during ordinary play. Use existing pile-native
  play/take and card-native SNAP/SLAM; keep setup and exceptional decisions.
- No cinematic delay to input, no speculative committed events, no leaked
  hidden cards. Respect local and OS reduced motion and forced colors.
- Preserve the accepted Pile City composition and public SEO/legal navigation.
  The rejected editorial redesign is not a visual reference.
- One feature branch and one integrated PR; scope checks during development and
  run the existing comprehensive acceptance once at final integration.

## Execution and acceptance

| ID | Priority | Scope | Status |
| --- | --- | --- | --- |
| GE5-01 | P0 | Current visual baseline: title, modes, table, special moves, results; review 390px and desktop; compare to canonical Pile City | Source inventory done; current screenshots pending |
| GE5-02 | P0 | Presentation ownership: scene, stage layers, committed event theater, card interactions, audio | Existing systems identified; stage light and entry cue added |
| GE5-03 | P0 | Shared game object/control style; consistent material, focus, selected, disabled and action states | Pile/card controls, mode tickets and arena menu chrome implemented; visual review pending |
| GE5-04 | P1 | Title, mode selection, room, profile, collection, handbook, store and outcome scenes | Mode selector, outcome hero and scene continuity across the public collection, handbook, store, club and matchmaking implemented; visual review pending |
| GE5-05 | P0 | Battle arena: readable physical objects, lighting, table hierarchy, turn/seat clarity; 2–5 seats and large hands | Arena composition and pile-depth slice |
| GE5-06 | P0 | Physical lift/drag/drop, multi-card travel, shuffle/deal/pickup and special cues | Existing gestures kept; frame-coalesced drag preview, distance-aware real-card flight and bounded transfer choreography implemented; runtime acceptance pending |
| GE5-07 | P1 | Refine existing Scene Motion, distinguish scene cuts and preserve focus/input | Decorative entry lighting and public camera panel cuts implemented |
| GE5-08 | P1 | Existing audio inventory, mix and contextual effects; optional supported haptics | Selection/committed cue mix improved; listening acceptance pending |
| GE5-09 | P0 | Device, visual, usability and performance acceptance | Pending |

## First implementation slice

- Explicit decorative lighting plane in the existing ArenaSurface.
- Existing city art is more visible on desktop; play remains dominant.
- Stable centered top pile card, bounded deterministic underlying offsets,
  differentiated stock thickness and ash appearance using public counts only.
- Printed pile/card-native action style and clearer active-turn hierarchy.
- No layout-bearing transforms added; no additional assets or runtime dependency.
- Keep old styles intact where they own layout, animation or card selection.
- Existing integrated viewport acceptance now checks the GE5 stylesheet,
  noninteractive decorative stage, and centered top card / bounded pile layers.
  The existing no-nested-center-panel assertion remains unchanged.
- This is a source-level candidate, not an approved visual target.

## Acceptance contract

Capture baseline/candidate screenshots and short motion recordings of 2–5
seats, ordinary and large hands, 320/360/390/430 portrait, landscape and
1280x800 desktop. Check no game-action regressions, card readability, hit
targets >=44px where applicable, keyboard and reduced motion/forced colors.
Verify public route navigation, private reconnect, setup, legal ordinary play,
all interrupt decisions, pickup and rematch. Use existing npm run ci:fast,
npm run build, npm run test:scene-motion and focused browser scenarios; run
full existing acceptance at integration. Do not create another CI pipeline.
Track p95 input visual acknowledgement <=100ms, 60fps target on suitable
reference hardware, separate network acknowledgement latency. These are
targets, not measured claims. Confirm actual mobile/desktop recordings and
owner visual acceptance before calling the redesign complete.

Deployment remains a separate gate; no production change from an unreviewed
feature branch. Reconcile this plan with current Vercel deployment and the
existing GE09 physical checklist instead of relying on historical Render
deployment evidence.

## Second implementation slice

- Replace the stacked lobby mode forms with one selected scene. Native links
  retain fragment destinations, current mode indication and normal modified
  clicks; no forced navigation or false queue availability. Invite mode and
  offline solo mode retain their own paths. Saved games remain visible in all
  modes and game-state changes are not coupled to selection.
- Reuse the city environment with a dark foreground and distinct printed
  mode emblems. All form values remain controlled and mounted when switching.
- Coalesce drag preview updates to one requestAnimationFrame; cancellation,
  pointerup and unmount clear pending frames. Commit remains synchronous
  against the actual pointerup position. No delayed game moves.
- Animate only the decorative stage-light plane through existing SceneMotion,
  respecting cancellation and reduced motion.
- Update existing browser scenarios to select the relevant mode explicitly
  and check visible/current mode state. No extra CI workflow.
- Source-level changes only; visual/device/build acceptance still outstanding.

## Third implementation slice

- Compose the existing outcome illustration, headline and copy as one comic
  outcome plate; keep replay immediately after it and make the player's actual
  finishing position distinct. No change to outcome, scoring, rewards or replay.
- Add a directional comic-panel reveal to native public camera/return cuts,
  with the existing fade/scale fallback where clip-path is unavailable. No
  change to route commit, snapshot budget or live-game exclusions.
- Quiet card-selection sounds use their own single bounded voice instead of
  cutting off an already-committed move or result cue. Muting, visibility
  changes and new committed cues stop both buses. Existing branded sounds,
  opt-in and haptic policies are preserved.
- Existing scene-motion regression now requires the decorative table-light
  cue. Audio listening, visual review and physical frame measurements remain
  required; no audio/visual acceptance claim from source alone.

## Fourth implementation slice

- Extend the existing bounded SceneLink navigation to the profile, shop,
  strategy, Quick Play fallback and lobby links. Legal routes, hash links,
  modified clicks, active games and private invitation navigation remain
  excluded by the existing controller.
- Existing integrated navigation coverage now verifies direct Friends
  fragment entry, exclusive mode visibility, and captures Friends/Online
  scenes at 390px and 1440px alongside the existing Solo capture.
- No new workflow or external assets. These captures must be reviewed after
  the existing browser run; they are not generated or accepted in this session.

## Fifth implementation slice

- Improve the existing committed real-card travel rather than introduce a
  duplicate overlay. Settle previous flights before measuring a new move,
  batch destination reads, and give arrivals distance-aware duration, a small
  arc and a landing beat. Existing input cancellation remains unchanged.
- Remote draw feedback animates only anonymous backs newly present in the
  actual visible stack; no invented backs or private face data.
- Special pile transfers show up to three physical layers based on the
  authoritative count (not always three); non-erosion pickup and DUMP travel
  with a short arc. Existing Final Duel and rejection ordering remain intact.
- Visual QA and physical performance measurements are still outstanding.

## Sixth implementation slice

- Give Solo, Friends and Online mode tickets distinct existing Pile City
  character art on viewports with room for it. No change to forms or labels.
- Reuse the city environment as a restrained scenic layer across the collection,
  handbook, store, strategy, player club and matchmaking. Preserve their reading,
  account and purchasing surfaces and mobile geometry. No new illustration.
- Keep the arena's settings and pile-inspection chrome visually connected
  to the existing arena. Quick Play fallback now lands in Friends mode.
- This is the candidate for integrated runtime verification. Art direction
  remains provisional until screenshots and gameplay recordings are inspected.

## Integration gate

The source implementation is a candidate for the existing ready-for-review
full acceptance workflow. Fast/security checks on the preceding revisions
passed; final commit and full browser acceptance must be checked separately.
Review the generated mobile and desktop screenshots and motion capture against
the existing visual baseline. A passing build is necessary, not sufficient,
for artistic acceptance. No production merge or new preview environment is
implied by moving the PR out of draft.
