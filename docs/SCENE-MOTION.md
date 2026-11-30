# PILEHEADS scene motion

Motion describes the illustrated world, not a generic web application. A page
arrives in layers; the brand remains a visual anchor, and the tabletop is
revealed without shifting the actual cards or controls.

## Architecture

- Root App Router template mounts a wrapper-free, presentation-only controller.
- Fallback SPA navigation reacts to committed pathname changes. A heading settles in
  380 ms; descriptive copy and decorative artwork follow, with a 440 ms foreground settle and a short ink reveal on the lobby choices. No first-load animation, scroll manipulation or experimental React/Next flag.
- Same-origin document navigation opts into native CSS View Transitions on
  supporting browsers, with a short root dissolve and named brand image.
  On fallback SPA link navigation, a bounded FLIP transition can preserve the brand
  when its position changes, without cloning DOM or taking screenshots.
- Lobby to active table: title settles over 240 ms, table opacity resolves over
  320 ms; the felt and engraving resolve independently with no geometry change to the interactive board. Returning to lobby uses
  the page entrance. Dialog panels settle over 260 ms on mount; they close
  immediately to preserve focus restoration and gameplay.
- Existing round, card, BURN, DUMP, SNAP and result animations are deliberately
  unchanged. The controller does not observe card state, moves, clocks or
  network events. The arena/home design PRs can merge independently.
- OS reduced motion always wins. The existing local motion preference also
  applies; full effects extend durations by 20%. In-flight scene animations
  cancel on reduced motion and route cleanup. Unsupported APIs or denied
  storage degrade without blocking functionality.
- No new dependencies, network requests or hosting costs.

## Validation

Build the integrated web app and start its server, or use an accessible PR
preview. With the existing Playwright Chromium tooling installed:

```sh
PILEHEADS_MOTION_BASE_URL=http://127.0.0.1:3000 npm run test:scene-motion
```

The focused browser scenario covers desktop, mobile, normal/full motion, OS
reduced motion, local reduced motion, route and lobby transitions, dialog
opening/closing, starting a round, overflow and uncaught errors. The same scenarios run in the existing integrated browser acceptance and may also
be selected using `STACK_ACCEPTANCE_SCENARIO=sceneMotion npm run test:web`.
The test supports both the existing controls and the new arena menu and captures
settled desktop/mobile screenshots in the existing CI artifacts. Manually review the brand transition on both a plain-anchor
document navigation and an App Router link, on Chromium and Safari/Firefox
(where unsupported features should fall back cleanly).

Native snapshots are limited to public scene navigation and released by a committed pathname, with a short timeout and immediate cancellation on live game entry or user interaction. This implementation is an enhancement to existing motion, not a replacement for card choreography.

## Cinematic public scene cuts (v2)

Selected Next links (masthead, title-screen CTAs and campaign play links) now
opt into a true same-document browser View Transition when available. The
browser captures the previous scene and reveals the new chapter through a
comic-panel cut; entering the lobby has a distinct upward table cut, and
returning home reverses the direction. The title-screen logo is a named shared
element. The committed-route observer releases the browser update; after a
220 ms budget a slow route skips the snapshot and uses normal entrances.
Public links retain ordinary Next navigation when unsupported, reduced motion,
private invitation, active table, hash or external destination. No game state
is wrapped in a native snapshot. Browser history stays native. The existing
Playwright scenarios exercise real routes, fallback, reduced motion and cleanup.


## Character direction and emotional feedback (v3)

The seven title-screen mascots now have individually authored poses and
timing (breath, ready stance, drift, toss, roll, groove, and flicker).
The original illustrations and scene layout remain untouched. Existing
manual/OS/in-game reduced-motion preferences win; intersection and visibility
observation pause ambient animation offscreen or in hidden tabs. No parallax
listener, polling, or new assets are required.

The arena menu uses a short paper-sheet entrance. Result headers and
illustrations distinguish first place, defeat, and escaping; rankings reveal
with modest opacity-only staggering. Special-move ink accents distinguish
BURN/SLAM, GHOST, SNAP/COMBO and DUMP/pickup without modifying cue durations or
the authoritative move pipeline. Gameplay controls, hand geometry, timers,
focus restoration and network state are unchanged.

The browser acceptance also checks seven unique animation names, the existing
pause control, offscreen suspension, resumption, and reduced preferences.


## Camera choreography (v4)

The dominant visual language is now a camera push towards the game, not a
full-screen comic wipe. Public route intent selects camera (play/quick play),
return (home), deck (deck/shop), paper (rules/strategy), profile, or chapter.
The native root plate holds the outgoing shot behind the incoming shot to
avoid a blank frame; the official brand and decorative city/lobby artwork
have independent snapshot groups. Mobile timings are shorter. No artificial
loading overlay or new imagery is introduced.

The same direction drives a committed-route fallback: illustrated environment,
characters, lobby card fan, public deck illustrations and rules artwork settle
independently. The existing ambient characters keep their own animation rhythm.
The live tabletop and card hitboxes are never translated or faded by the scene
director. Only the decorative felt and engraved rim receive a table entrance;
existing deal, move and result choreographers still own gameplay animation.
Dialogs receive a short opacity-only entrance, and pointer/keyboard/wheel input
cancels committed scene motion. The existing OS/game reduced-motion preferences
remain authoritative.

Primary public links use selective Next prefetch and ordinary Link semantics.
Native snapshots remain bounded to a 220 ms route commit budget; private
invites, active tables, and unsupported browsers use normal navigation. Global
cross-document opt-in was removed because it also covered private and active
game pages. Selected public anchors now use SceneLink, without intercepting
hashes, downloads or external links. Browser history continues to use committed
route fallback rather than interception.

Acceptance: run the existing focused browser command; optionally set
`PILEHEADS_MOTION_VIDEO=1` to collect videos in artifacts/next/scene-video.
The regression test records native shot intent, verifies the fallback art
entrance and checks that scene WAAPI never targets the interactive board.
Review actual mobile and desktop recordings before claiming visual acceptance;
this revision does not claim a browser performance measurement.

References: https://developer.chrome.com/docs/web-platform/view-transitions/same-document
and https://developer.apple.com/design/human-interface-guidelines/motion.
