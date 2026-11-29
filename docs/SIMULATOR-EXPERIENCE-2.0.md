# PILEHEADS — Simulator Experience 2.0

Status: proposed implementation plan, not implemented.
Baseline: PR #258, V12 commit `93ce7b8d18ebbf4dff574d41c2ac007621b1d247`. Fast checks, full acceptance and security passed at planning time. Passing tests do not establish artistic acceptance. The user rejected the incremental reskin direction and wants a structural, organic, game-first experience.

## Product brief
Make the simulator feel like a native, professionally art-directed digital tabletop game in Pile City, not a responsive website containing cards. Remove unnecessary permanent chrome and competing panels. Prioritize a coherent scene, spatial player seating, legible cards, a tactile hand, contextual actions and expressive committed-move feedback.

Retain the homepage's illustrated vintage-comic vocabulary (official card artwork, warm paper, ink outlines, teal/red/gold accents), but keep the arena visually quieter than the landing page. Do not copy a full homepage image into the game or bake UI into scenery.

Non-goals: changing game rules, replacing the engine/network protocol, changing the canonical deck, expanding monetization, adding a new renderer or paid infrastructure. Do not promise native platform fullscreen; use a responsive immersive viewport with safe-area handling and natural scrolling for exceptional hands/short screens.

## P0 — Establish reference and protect the baseline
- Preserve the V12 baseline; branch the structural work from its reviewed commit, not an accumulating V13 skin override. Coordinate with open PR #258; do not merge the redesign prematurely.
- Inventory actual markup, state branches and shared selectors. Capture setup, normal play, selected cards, opponent turn, DUMP targeting/counter, SNAP/SLAM, BURN, face-up/blind, large hands, reconnect and results at representative widths. Preserve before images.
- Create an art-directed target for portrait and landscape/desktop. Use official assets and separate environmental, felt, seat, card, effect and HUD layers. Resolve proportions and composition before producing production assets. Establish a visual checkpoint rather than another tiny styling iteration.
- Record baseline viewport geometry, image transfer size, performance and interaction tests. The known slow-mobile landing-page LCP result is not a measured arena baseline.
- Deliverable: reference views, state inventory, baseline metrics and acceptance matrix.

## P1 — Separate presentation from game authority
Current components in apps/web/components: game-table.tsx orchestrates state, engine, room transport, coach, analytics and presentation; opponents-strip.tsx, center-board.tsx, player-hand-area.tsx, action-dock.tsx and move-theater.tsx already expose useful boundaries. tabletop-layout.css owns much of the existing viewport geometry.
- Extract a typed presentational ArenaScene/ArenaHUD shell and UI-only view model derived from existing authoritative state. Proposed child boundaries: TableSurface, SeatRing, PileCluster, HandTray, ContextActions, ArenaMenu, ArenaCoach, ResultScene. Names are provisional.
- Retain the existing action callbacks, refs, card IDs, keyboard/drag handlers, selection, layout solver and motion anchors. Do not duplicate legality or room state in the presentation layer.
- Keep old layout selectable for comparison during development via a local/internal flag; no separate public product, no new paid service. Avoid new permanent CSS overrides; isolate new arena tokens/styles and retire superseded rules only after regression tests pass.
- Deliverable: new render boundary, no behavior changes, and baseline parity.

## P2 — Structural arena layout (highest visual priority)
- Replace full website header with a compact brand/menu/status HUD. Rules, settings, leave confirmation, audio/motion, room code/invite and connection status remain discoverable; critical reconnect/turn states remain visible. Use semantic button and accessible drawer/dialog with focus return and Escape.
- One illustrated table, not a grid of cards/panels. Environmental layer is restrained; soft illumination, inked wooden edge, felt, printed zone marks and subtle depth. Use real DOM card components and decorative pointer-events:none assets.
- Desktop: seat opponents around upper/side edges according to seat count and available space, center pile as visual anchor, stock left, burn right, self hand along lower edge. Portrait: compact top seating fan, central pile trio, personal face-up/blind stacks and hand below, bottom contextual actions. Landscape/short screens adapt rather than crop. Seat identity and reading order remain stable.
- Rebuild seat nameplates as compact badges associated with their stacks; preserve active/out/disconnected status, inspectability, targetable DUMP seats, keyboard interaction and privacy. No client receives opponent hidden faces.
- Move the long coach strip into a short contextual bubble; offer an explicit way to reopen tips. Keep required phase instructions and persistent accessible announcements.
- Remove redundant permanent footer and duplicate labels only where equivalent discoverability and accessible naming remain.
- Deliverable: visibly different, navigable arena for 2–5 players, portrait and desktop. No additional rules changes.

## P3 — Tactile hand and contextual action system
- For small hands, use a shallow fan/arc with stable positions, touch-friendly exposed card areas, and an intentional lift/outline on selection. Preserve readable faces. For larger hands, use the existing adaptive layout/expand controls or improve the solver without reducing existing hit-target safeguards. No unrelated card shaking or overlap of selected cards and actions.
- Make the active zone (hand / face-up / blind) explicit visually and in accessible text. Retain the ability to play matching cards, bridge a last hand card to matching face-up cards, choose blind cards, swap in setup, sort, clear selection, and play a matching immediate draw where supported by existing rules.
- Rebuild ActionDock as an integrated contextual tray: idle = concise prompt; selected legal cards = primary Play with count if useful; Take pile remains available whenever existing rules allow; setup = ready/start controls; DUMP = target/counter instructions; SNAP/SLAM = immediate existing follow-up affordances; waiting/busy/offline = honest status and no misleading enabled actions.
- Support both tap/select + commit and existing drag/drop. A visual redesign must not introduce accidental plays or require a gesture for a critical action. Keep action controls in flow or reserve their space; do not cover the hand.
- Deliverable: every existing interaction works from the new composition; no permanent disabled-action clutter unless the affordance is useful for learning.

## P4 — Motion, characters and round climax
- Extend existing MoveTheater, useCommittedCardTravel and useRoundChoreography. Animate only committed events, respect existing counter/follow-up timing and server authority, and never wait for decorative animation before accepting a legal action.
- Directional travel for played cards and DUMP; short flame/ink burst for BURN, distinct compact effects for GHOST/RESET/UNDER/SNAP/SLAM/other existing actions; deal and turn handoff cues; no new gameplay semantics. Use official illustrations, lightweight SVG/CSS and optional existing feedback controls. No permanent animated clutter.
- Redesign results as collectible comic posters: winner/loser-specific official art, standings, rematch, share, lobby/leave and tournament context. Preserve existing round history consent and functionality.
- Honor reduced motion, mute/feedback settings and forced colors. No flashes, obscured critical controls or animation-based information without a textual equivalent.
- Deliverable: event/state-specific captures and clips, not just static screenshots.

## P5 — Release gate and cleanup
- Check 320, 360, 390/412, 768, 1024, 1280 and 1440 widths; portrait/landscape, short height, safe areas, browser bars and 200% zoom. Ordinary hands must fit the usable viewport where feasible; exceptional hands/zoom scroll without obscuring controls. Keep action targets at least 44 CSS px.
- Cover 2–5 players, local bots, online private rooms, setup, all card stages, legal/blocked/matching selection, voluntary take, four-of-a-kind burn, DUMP counter, SNAP/SLAM, immediate draws, reconnect, offline and rematch/results. Retain current engine and browser tests; update obsolete presentation selectors without weakening behavioral assertions. Include keyboard, screen reader and reduced-motion checks.
- Verify actual captures and clips against the visual target: no dashboard panels, no clutter, unmistakable PILEHEADS art direction, legible cards, clear active player/next move, naturally associated seats, no accidental overlays or clipping. Review with real-device touch testing. User visual approval is the artistic gate; CI alone is insufficient.
- Compare arena performance against measured baseline; optimize asset sizes, prioritize initial card assets, lazy-load noncritical art and effects, avoid extra libraries/requests. Proposed targets: no meaningful regression in initial load or input responsiveness; standard web-vitals targets where measurable (LCP <= 2.5s, CLS <= 0.1, INP <= 200ms at p75 field data; lab proxies are not field measurements). No paid infrastructure changes.
- Run full CI once per coherent milestone, fast targeted checks during development. Fix regressions, remove temporary flags and obsolete arena CSS after parity, document the final architecture and rollback path. Merge only the verified and visually accepted revision.

## Priority / dependencies
P0 -> P1 -> P2 -> P3 -> P4 -> P5. P2 and P3 are the core structural redesign, not optional polish. Artwork preparation can proceed alongside P1. Do not spend another iteration changing rim colors before P2/P3 are working.

## Decisions / open questions
- Responsive HTML/CSS and original assets, not canvas/WebGL or native rewrite; proposed based on existing architecture.
- Retain all authoritative mechanics and private-card boundaries, existing room transport and hosting.
- Actual art target and exact seat geometry need prototype/visual review; no new target image or production implementation is supplied by this planning document.
- The previous V12 PR remains open at plan time. This document does not approve or merge it.

## Implementation milestone A — structural scene (in progress)
- Work is isolated in `design/simulator-experience-2` from the documented baseline. The parent design PR remains unchanged; rollback is branch selection.
- Introduce ArenaSurface and ArenaMenu presentation components, scoped arena stylesheet, reduced header, native menu disclosure with Escape, responsive seat composition, small-hand fan and contextual action tray. Preserve game authority, room invitation controls and stable test/animation anchors.
- Adapt existing browser selectors to open the game menu before accessing rules/settings/leave. Keep existing gameplay assertions and viewport checks. Fresh visual QA and CI are outstanding. No claim that final artwork, expanded move theater or result scenes have been completed.

## Implementation milestone B — composed tabletop and action lip
- First structural full run passed core, then failed before any browser assertion because integrated server readiness was not reached. Capture process diagnostics and permit a bounded startup window; do not treat this as proof of a harmless transient failure.
- Move the single authoritative ActionDock inside the physical table in setup/play, keeping result actions outside the overlay to preserve rematch and share accessibility. Add a dedicated arena-board grid with real side seating on wide screens, engraved SVG surface, muted city atmosphere, official mascot emblems, shortened pile and hand labels, explicit rank marker, and a paper results poster. Decorative art is independent of the actual cards and targets. Preserve exact action handlers, accessible labels and core motion anchors. New visuals are authored vector/CSS plus reused approved city/card art, not a fully painted new scene.
- Still need fresh browser captures, all-state interaction verification, dedicated motion improvements and art approval. No production merge.

## Implementation milestone C — committed event ink
- Add independent, pointer-transparent vector impact marks for BURN/SLAM, DUMP/pickup, GHOST, SNAP and other committed cues. The existing cue timer, transfer endpoints, accessibility status and motion core remain authoritative. Suppress added decorative marks for reduced motion and forced colors. No new runtime dependency.
- Visual results and all browser behavior remain subject to release acceptance. This is not a claim that the original plan is complete.

## Milestone D — offline and interaction parity
- At commit 42ea10b76aba2568cea86d49914155b03515fabd, fast/security checks passed. Full acceptance failed in the offline test because its old direct Leave table locator did not open the new menu; it had already completed homepage, analytics, PWA installation and offline initial move/resume. No gameplay screenshot was published by that run. Update the actual offline path, include all new arena art in the explicit public snapshot, and capture the disconnected arena before the remainder of the round test.
- Suppress game hotkeys while the native menu is open; Escape closes only the menu and restores focus without clearing selected cards. Pointer interaction outside dismisses the disclosure. Restore hidden practice tips directly from the menu. Add actual interaction assertions, retain all previous acceptance assertions and 44px targets. No engine changes. New renders and full acceptance still required.

## Milestone E — measured layout and render review
- Milestone D passed complete offline round (84 moves), offline cache isolation, shared navigation, local setup/play at 1280×860, 390×844, 360×740, 2–5 seats at 360×740, and 430×932. Full acceptance then stopped at 1280×800 setup: dock bottom 814.3px exceeded viewport. Existing viewport assertion is retained.
- Reviewed actual published mobile, desktop, five-player and offline captures. The engraved table and card fan are visible, but disabled controls were faint and desktop setup wasted height. Place desktop prompts and buttons side-by-side, remove unused disabled inspection space, compact non-card geometry, increase disabled action contrast while keeping disabled semantics, and restore small opponent avatars where space permits. Add desktop 4/5-player spatial assertions and screenshots.
- This is a targeted visual and functional correction, not a declaration of final art approval. New full acceptance and actual updated captures required.

## Production integration
Integrated stacked homepage and arena branches with main 527b8500544fcb130b1392c1bad34495f2ea8c81. Preserve commerce, referral attribution, scene motion, player/account and marketing work. Homepage keeps compact three-item navigation with the product CTA and footer linking to the shop; public navigation retains Shop. Combined revision requires release checks.
