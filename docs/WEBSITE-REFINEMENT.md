# PILEHEADS website refinement — 2026-11-29

Preserve the accepted Pile City stage, artwork, layout and scene motion. The rejected editorial overhaul is not a reference. This first pass consolidates masthead styling into product-shell.css and introduces shared printed-panel tokens for restrained framing, depth and body copy. Homepage chapter rhythm, lobby tickets, public guides, profile and shop are refined without altering routes, analytics, gameplay, auth, card geometry or motion controllers. The homepage retains its existing three links and dedicated Play CTA; the profile link no longer impersonates the primary play action.

## Review gate
- Compare main and this branch at 320, 390, 768, 1024 and 1440 CSS pixels; capture home, lobby, deck, rules, shop, profile and a running game.
- Confirm all existing navigation links, keyboard focus, 44px controls, contrast, reduced motion, no overflow and original card assets.
- Review visual hierarchy and typography, specifically avoid new borders/shadows where not necessary.
- Run existing fast/build/browser and scene-motion checks once against this branch. No merge before visual review. The active game/table geometry is deliberately unchanged in this pass; later refinements should be screenshot-driven.

## Verification to date
- TypeScript and integrated static production export passed for c892717 (19 pages).
- Mobile browser captures generated for all seven shared navigation routes, and a real mobile practice round. The navigation scenario exceeded its 600-second worker limit; the brand scenario later timed out waiting for a stable Start round control. These are incomplete acceptance runs, not passing suites.
- Recovered low-resolution mobile homepage and tabletop previews; original composition preserved. Follow-up arena CSS adjusts label legibility and disabled control contrast only, leaving geometry, motion and logic intact. Revalidate this follow-up before merging.

## Activation and public-shell follow-up
- Put factual game format, free online access and no-account entry in the existing hero. Preserve scene and original tagline.
- Prioritize immediate bot play; group custom table controls without removing or concealing any playable mode. Reduce mobile lobby introduction and omit its decorative poster below 600px, pending visual sign-off. Private invitation remains unchanged. Keep Quick Play restrictions explicit.
- Public guides gain a keyboard skip link and use the existing bounded scene navigation for footer routes. Add a title-screen facts assertion to existing homepage browser scenarios.
- This is an incremental refinement, not a full scene redesign. All changes require integrated CI, live browser/mobile review, and playtest acceptance. No claim of verification before these pass.

## Arena activation and result follow-up
- Teach only the relevant action: ready/setup, no legal move, blind/face-up stage and invalid selection. Preserve existing SNAP/SLAM and DUMP precedence, action labels, engine and network behavior.
- Remove an unconditional next-round promise from first-place copy; tournament completion and continuation remain server-driven. Provide a named round-actions region with minimum 44px controls without moving the results overlay or changing table geometry.
- Extend the existing coach regression suite; do not introduce a new workflow. Visual and full browser acceptance remain required.

## Browser acceptance correction
The full build/core passed, but run 46320989402 stopped at the homepage masthead ink assertion: the unified shell changed the inherited link color from the established title-screen ink. Restore the explicit approved ink in the shared rule and retain the exact browser assertion with diagnostics. Re-run acceptance; this is not visual sign-off.

## Player journey refinement
- Separate the intentional two-player guided setup from custom uncoached player counts. Keep instant guided play as the primary action and retain special move drills.
- Put saved-round replacement information before the destructive new-round action; preserve the resume and drill behavior.
- Put joining a room before room creation settings; use a named native form so keyboard Enter submits a complete room code. Keep one shared nickname and existing room mutation guards.
- Present replay before optional result sharing; do not change tournament readiness, undo, or game rules.
- Align limited matchmaking copy with the public navigation acceptance test. Extend the existing public launch scenario; no new workflow.
- Remaining acceptance: integrated typecheck/build, browser scenarios at 320/390/768/1440, keyboard and touch checks, and actual player timing. This is a focused usability increment, not a visual redesign or a completed live UX audit.

## Cross-journey follow-up
- Main-content skip links for lobby, matchmaking and Player HQ. Keep the approved masthead and all route labels; no navigation redesign.
- Direct drag previews the exact group of IDs that the existing legal-move lookup commits, including a complete final-hand bridge. The visual clone is pointer-inert, with no change to legality, matchmaking, or engine rules. Expanded hands retain their existing scroll/tap behavior. Physical multi-card gesture testing remains necessary.
- A completed local game or practice drill replays immediately; online rematch confirmation and tournament readiness remain unchanged. Preserve winner-first and original seat count behavior.
- Closing a dialog with Escape no longer clears card selection; focus trap includes native disclosure controls. Suppress repeated keyboard activation of pile and opponent targets.
- Separate the matchmaking countdown from live-region announcements; promote the playable fallback only when matchmaking is unavailable or restricted. Add contextual multi-selection guidance and accessible sort-state descriptions.
- Extend existing browser tests, including local one-tap replay, keyboard skip and single-card drag preview. Full visual audit, accessibility review, real multi-card pointer testing and production verification remain required. No runtime tests were executed in the editing session.

## Edge-case and feedback pass
- Use selected IDs unchanged for a drag, and only expand an unselected face-up bridge. Dragging a selected final-hand card no longer duplicates its ID. Preview and actual submission share the same selection logic; the engine's exact legal-group validation remains authoritative.
- Existing deterministic final-hand bridge browser fixture now exercises actual captured-pointer dragging, the two-card preview and resulting move rather than only the Play cards button. This test is added, not yet observed passing.
- Make copy-invite success visible in compact mobile headers, then restore the room code. Keep the existing clipboard and native-share behavior. Place room connection notices within the relevant lobby card rather than below the footer.
- Account and guest play actions still enter the lobby if browser preference storage is blocked; nickname can be entered directly. No sign-in, progression, privacy or storage policy changes.

## Touch selection consolidation
PR #270 introduced horizontal sweep and group lift; its full acceptance failed in the spread-hand sweep scenario. Consolidate the gesture with the previously passing #273 group preview rather than adding a second competing implementation. Matching cards receive a transient visual preview without changing geometry during pointer capture; release commits the selection once and a cancelled sweep does not change it. Vertical movement in the compact layout lifts the selected group; expanded mode keeps native vertical scrolling. Gesture lifecycle is bounded to the current move/turn/phase/layout. Add CDP touch regression assertions for visible endpoints, preview, committed selection and cancelled lift. This combined candidate requires its own CI and physical touch review.

- Combined acceptance run 46325953573 passed fast/security but stopped at the 360×740 first-play viewport: the longer coach copy pushed the action dock below the screen. Shorten the first-move tip, retain swipe guidance, and preserve the existing viewport assertion. The actual touch sweep scenario was not reached in this run.

## Deep journey refinement — next pass
This pass retains the accepted Pile City identity, the existing controls and all rules. Implemented direct mode shortcuts (solo, friends, online), goal-first onboarding copy, live seat composition before room creation, authoritative per-seat readiness and open-seat labels during private setup, an invite action where players actually wait, and a private-table route from progression. Lifted selection sources are visually dimmed; enabled actions get press feedback respecting OS motion preference. No new game state, analytics, monetization, rewards, profile schema or server operations. Remaining: real-device visual review, physical touch sweep verification, deeper visual art/motion pass, and observed first-time/human multiplayer sessions. No claim of completing a full redesign or independent user testing.

## Deep journey refinement — visual continuity and game feel
Continue the same PR with an explicit friends/matchmaking path from the existing homepage gameplay chapter, distinct bot character portraits and human monograms, compact stage markers integrated into the hand/table labels, action-first turn guidance instead of repeating the heading, and the actual round continuation controls inside the result overlay. Add existing character art to committed special-move captions, with reduced-motion behavior preserved. Keep all existing game rules, timers, server contracts, consent and share behavior. Result actions appear once, and final tournaments still expose Back to lobby. No new visual assets or dependencies; runtime, mobile/desktop screenshots and human physical interaction have not been independently reviewed.

## Game feel: physical dealing, card travel and feedback
Continue after #282 with a presentation-only refinement. The deal visits occupied seats in an interleaved rhythm, committed pile travel settles more quickly, newly drawn artwork moves without moving the card button, and real input settles ongoing decorative motion. Drag previews match measured card width, tilt gently with pointer movement, and show legal or blocked pile hover using the existing legal move groups. Respect both motion preferences, preserve opt-in sound/haptics, and add one short haptic when a committed opponent move hands the turn to the user. No gameplay timing, reaction window, authority, data or asset changes. No manual CI or device acceptance claimed.
## Card-local interrupts
Move SNAP and SLAM from the action dock to the actual eligible card group. Render one actionable button per engine-provided interrupt on a visible anchor card, highlight all group members, preserve separate normal selection and keyboard shortcuts, and disable actions while submitting or choosing a DUMP target. Never reveal hidden cards or invent an opportunity. Buttons stay within card footprints; no extra hand row, dependency or engine timing changes. Added a targeted assertion in the existing SNAP-burn scenario. Physical interaction and visual acceptance remain unverified.

## First-time experience, continuation and screen coherence
Make first-play instructions shorter and highlight the legal cards/current action in place, without a mandatory tour. Surface the existing drill descriptions, preserve the saved game when practicing, and route completed solo games into friends or practice options via the existing lobby. Make matchmaking stages visible using existing queue state and give signed-in players direct anchors to their profile, real progression, history and settings. Existing consent, persistence, rules and reward policies remain intact. No additional backend calls or dependencies. This is a source-level implementation, not a measured usability outcome or device acceptance.

## Table-native play: remove the permanent action bar
Ordinary play now renders no action dock or reserved row. The real pile is the drop target and displays Take pile only when the authoritative options permit it, or Play cards when a legal group is selected (tap/keyboard alternative to drag). Clearing a selected group restores voluntary pickup. Card-local SNAP/SLAM stay unchanged; blind flips stay on cards. Undo and reactions move to the existing game menu. Setup, pending DUMP/counter decisions and results retain context-specific controls. Keep the screen-reader announcement without a layout row. Existing acceptance scenarios now target the pile, assert no ordinary dock and retain viewport/card-geometry assertions. No game rules, timers, dependencies or backend changes. Device review remains necessary.
