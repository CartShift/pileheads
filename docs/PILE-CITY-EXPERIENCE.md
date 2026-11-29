# Pile City game experience — art direction and implementation
Status: first implementation, visual acceptance pending. The approved visual direction is the illustrated homepage concept, not its literal generated pixels. RC3 card faces, backs and logos remain canonical.

## Phase 1 — Homepage
- [x] Independent CSS sky/cloud, city, character, table, card, effect and semantic UI layers.
- [x] Reuse the canonical logo, card backs, Explorer, Chef and Royals as separate character assets; keep the curated crew artwork in the closing scene.
- [x] Split skyline and city plaza into aligned independent SVG environment files.
- [x] Original lightweight SVG environment inspired by Pile City; it deliberately avoids unapproved character redesigns, invented suits and card artwork.
- [x] Centered real play CTA, rules link, responsive re-composition, native pause control and reduced-motion behavior.
- [x] Keep existing campaign tracking, SEO, waitlist, actual gameplay screenshots, legal/footer routes and remaining content.
- [x] Add integrated browser acceptance assertions.
- [ ] Verify desktop/mobile screenshots (320, 390, 768, 1280, 1440 widths; zoom 200%), keyboard focus, contrast and motion pause.
- [ ] Measure LCP, CLS and downloaded image bytes on a throttled mobile device.
- [ ] Art-direction pass: replace the simplified SVG with a professionally illustrated environment layer, expand individual mascot poses beyond the existing curated assets and verify against RC3. Do not copy the full concept image into production. Preserve the editable SVG as fallback.

## Phase 2 — Shared game UI
Define scoped visual tokens from existing brand values, reusable game buttons, comic labels, action bursts, focus and disabled states. Keep semantic HTML and existing game navigation. Test every component at touch and keyboard sizes; don't introduce a runtime animation library or paid dependency.

## Phase 3 — Lobby and tabletop
Recompose the lobby as a game-mode selection screen, with explicit quick play / invite / bot routes. Treat tabletop as a game arena: visual seat identity, clear card stacks and safe action dock. Update result and waiting scenes. Do not change rules, server authority, privacy, timing windows, room transport, state machine or analytics. All event animation remains downstream of committed game events. Verify multiplayer, SNAP, SLAM, DUMP counters, reconnect and reduced motion.

## Phase 4 — Rest of product
Extend the art direction to card gallery, rules, profile, leaderboard and physical deck waitlist. Do not imply unavailable commerce or competitive features. Treat Pile City names and lore as proposals until approved.

## Release gate
No production merge until automated checks, browser screenshots and visual review pass. No new hosting or paid dependencies. Preserve mobile performance and existing WCAG behavior. The new scenery is a hand-authored vector first pass, not a finished production illustration; current mascot animation is whole-image motion, not skeletal or character-specific animation.

## Reference-led visual refinement (in progress)
- The user-supplied illustrated homepage is the visual target. Use independent extracted scenic and character fragments from the approved composition, not the entire screenshot. Real navigation, official logo, headline, CTA, rules and official card faces remain HTML/CSS and canonical assets.
- Build extracts optimized WebP layers from a versioned artwork atlas. The current extracted DJ, Skater, Burn and static background cameos are **concept fragments**, not new RC3 card masters. Hand-traced edges and fictional props need an art cleanup pass; no changes to the playable deck.
- The design restores the cream navigation, big centered brand mark, illustrated city, red tabletop, and deck ribbon. Existing CTA routing and funnel instrumentation are preserved. Final visual QA and real-device acceptance are required before merge.

## V3 art-first rebuild
- V2 screenshot cutout composition was rejected in visual review. Its atlas is no longer built or referenced by the page.
- V3 uses a purpose-made continuous, character-free Pile City illustration with the tabletop painted into the scene. The cards, existing transparent Explorer/Chef/Royals, effects, navigation and CTA remain independently rendered.
- The new background source has a desktop and optimized mobile derivative; no generated interface pixels are used. Existing character artwork is a temporary choice while matching standalone DJ, Skater, Burn, Ghost and Hero assets are created and verified.
- The prior CI failure was a stale CTA locator in the GA4 browser suite; updated to match the real Play now link. Visual acceptance, screenshots and animation checks must pass before any production merge.

## V4 composition and original-character pass
- V3 desktop/mobile captures were visually rejected: cream haze obscured characters, mobile used a disconnected landscape and gradient, and CTA frames were generic. V4 removes the haze and rebuilds the scene with a dedicated 840×1260 portrait illustration, seven RC3-source transparent mascot assets, authentic cards, hand-authored chamfered SVG button frames, a reduced title-screen navigation, and a crest above the crew ribbon.
- Mascot atlas is a derivative of the existing high-resolution official RC3 face sheet (Drive file 1tZTxLYeR3gDZ2V7Tg1rHa67j0Ax6qj8E); transparency masks isolate the original character artwork without replacing any playable card. The Ghost and Burn masks required manual tracing. Exact concept poses remain different from the reference.
- Desktop and mobile backgrounds contain no embedded navigation, logo, characters or calls to action. Static tabletop is part of the continuous environmental painting; official card backs and mascot layers remain separate.
- Home-only navigation intentionally removes redundant Play online and Quick Play header links; the primary hero /play link leads to all existing modes. Other routes retain their standard five-link navigation. PWA selector updated to the actual hero label; analytics and routes remain intact.
- Release requires screenshots and human visual approval. No merge on CI alone.

## V5 art polish
- Add a soft independent cream spotlight behind the title, headline and CTA but below the character layer. No opaque content panel and no fade on characters.
- Refine title dimensions, action frame rhythm, comic emphasis, table card scale, mascot composition and crew ribbon. Add decorative signage on desktop only; mobile keeps its bespoke portrait environment.
- Preserve the canonical assets and gameplay routes. Fix exact hero CTA selection in full browser acceptance and verify lighting z-order. Visual quality must be assessed from actual captures; not a new generated mockup.

## V6 final homepage cohesion pass
- V5 actual desktop, tablet and phone captures were reviewed, and all three CI workflows passed. Retain the successful composition and soft cream lighting.
- Refine mascot spacing and constrain table cards closer to the illustrated felt; maintain seven independently animated mascots and the official card backs.
- Extend the existing red, cream and new gold illustrated button frames to the lower landing-page chapters, including the interactive move demonstration. Preserve links, labels, consent, rules, physical-deck status and gameplay behavior. Add a subtle print/poster chapter treatment rather than repeating the hero art.
- Verify the updated rendering and full acceptance before production merge. No claim of visual approval from code changes alone.

## V7 illustrated editorial pass
- V6 full CI passed and real captures were reviewed. Replace generic benefit icons with three original-character comic panels, elevate the existing hero lighting and typography, and add chapter-level poster composition to the lower landing page.
- Carry cream navigation, illustrated CTA frames, original mascot artwork, bold poster headers and paper textures into the public deck, strategy and rule guide shell. Do not modify the active game or rules content.
- Derive responsive 600px portrait and 1120px landscape environment assets from approved sources; retain full-resolution source options for high-DPR or large screens. No new paid assets or runtime dependencies.
- Review actual V7 captures and lab performance after full acceptance; do not merge on intent alone.

## V8 actual phone feedback
- User-supplied V7 mobile screenshots show dark-on-dark Turn the tables title, a visually intrusive motion checkbox, and adjacent red product/closing sections. The title regression was caused by a legacy broad header selector; restrict it to top-level headers and explicitly style the editorial heading.
- Replace visible checkbox label with a compact native checkbox-driven pause/play icon (44px hit area, accessible name, focus, reduced-motion behavior preserved). Add original Burn artwork to the move title and switch closing chapter to deep teal for a more deliberate visual rhythm. Preserve exact links, gameplay demo and product/availability information.
- The floating translation/accessibility overlay visible in the phone screenshots is not established as part of the website; do not remove unrelated controls on speculation. Review actual V8 desktop/mobile before release.

## Site-wide visual continuity V9
- Route inventory: homepage, play/lobby/invite/offline, Quick Play, profile, deck, rules, strategy, comparison guide, deck updates, legal documents, and active arena/results. Legacy print/playtest/lab and internal growth dashboard remain purpose-built; preserve print dimensions and administrative utility.
- Shared cream masthead and illustrated button frame family extend to lobby and profile; use warm paper game-mode tickets, official character artwork, and a distinct game-club composition. Quick Play stays restricted. Legal text unchanged, with readable paper presentation. Arena retains geometry, card state semantics and action timing while getting scoped felt/ink treatment.
- Fix V8 44px checkbox assertion: a 44px outer box minus its 2px border on each side left only 40px for the native control. Use 48px outer rim, at least 44px native hit target.
- Add actual 390px/1440px route screenshots and shared masthead assertions to the existing acceptance suite. No production merge until validation and visual review; signed-in, queue, error and legacy states still require dedicated captures.

## V10 — Active table visual pass
- User-provided V9 mobile screenshot showed a largely monochromatic, dashboard-like arena. Preserve existing layout and interaction semantics, but differentiate the felt, warm wood-tone rim, red center mat, paper coach strip and enabled action controls. Add inline decorative crown/flame emblems (no additional network requests).
- Preserve all controls, card geometry, active and DUMP-target states, rules, motion, and offline behavior. No game-engine change. The existing viewport tests remain unchanged except for verifying the new arena and decorative emblem. Full acceptance and actual mobile/desktop captures are required before approving visual quality.

## V11 — Table finish and event identity
- V10 full acceptance, fast and security checks passed. Reviewed real mobile/desktop game, BURN/DUMP, online results and lobby captures. The central red ellipse looked detached and the results and event cues still felt generic.
- Refine the inner wood rim, fitted red mat, opponent plaques, enabled controls, printed results poster and comic-style committed-event captions. No change to move authority, timing, layout measurements, input targets or event text. No external runtime assets. Keep reduced-motion and forced-colors behavior. V11 needs fresh visual and browser acceptance before release.

## V12 — Continuous physical tabletop
- V11 full CI passed; the user's actual phone screenshot still showed a rectangular red center panel and a largely empty full-width opponent card. Replace the divided green/red board with continuous red felt and a printed gold center ring, narrower opponent name/card grouping for two-player games, and a subtle active-hand spotlight. Improve small gameplay labels with readable body typography rather than condensed display type.
- Keep every existing gameplay control, state, rule, privacy boundary, card size/stack, drag target, keyboard action, event timeline, and large-hand layout. Expose visual-only seat count and card-stage attributes; no engine or network changes. Forced-colors fallback retained. Add assertions for continuous surface and keep existing initial viewport, multiplayer, and adaptive-hand coverage. Fresh captures required for visual sign-off.
