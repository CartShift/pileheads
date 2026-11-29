# PILEHEADS visual overhaul 2.0

## Direction
Editorial game-publishing art direction: official art is the hero, cream printed paper is the quiet reading surface, deep teal anchors the world, red is reserved for primary action. Prefer composition, contrast and typographic scale over repeated bursts, bevels, borders and shadows. The desktop hero uses an asymmetric poster layout; mobile keeps a stacked title and independent illustrated scene. This is a deliberate departure from the centered V8 title arrangement, not a literal recreation of the reference. No new card or mascot art.

## Initial implementation
- Homepage: asymmetric title/scene, one primary CTA, calmer navigation, factual play information, less ornamental crew strip, open editorial comic panels and restrained chapter backgrounds.
- Shared shell: quieter lobby mode cards and player profile surfaces.
- Canonical responsive art sources, seven mascot layers, pause/reduced-motion, semantic headings, tracking, links, consent and game preview remain.
- No dependencies, network requests, commerce changes, rules changes, new animation library or paid services.

## Second implementation pass
- Public guides and deck gallery use open editorial layouts, consistent navigation, paper/teal surfaces and red play actions.
- Physical product spread gives authentic cards more room without suggesting the deck is available for sale.
- Arena material and results polish retains the existing burgundy table, hand solver, control dimensions, turn cues and animation timing. No rule changes.
- Browser contracts updated for shared cream masthead and separate title/art zones. Previous commit passed fast CI and security; this commit requires fresh checks.

## Remaining work in the coordinated overhaul
- Capture and review actual desktop, tablet and mobile previews; refine mascot composition and text hierarchy using real screenshots rather than mockups.
- Visually review public rules, deck, shop, profile and lobby journeys and finish any remaining style debt after acceptance.
- Visually review tabletop materials, result screens, turn feedback and waiting/reconnect; validate SNAP, DUMP, bot and multiplayer rounds.
- Verify the cinematic transition changes from PR #265 together with the editorial composition. Its independent full acceptance passed; its exact changed files are integrated, with the three homepage link/logo changes resolved against the editorial layout.
- Reconcile competing stylesheet rules and establish a single owner for each surface once the visual direction is accepted.

## Integration pass
- Fixed the integrated static-export test to assert the intentional new benefits headline. The failed full run had passed all 73 core test files, then stopped at the legacy literal `Why PILEHEADS?` assertion before browser capture. The updated assertion still checks exported content; no checks removed.
- Integrated the independently green cinematic transition PR #265, preserving public-link scope, bounded native transitions, reduced motion and active-game exclusions. Combined acceptance is still required.

## Acceptance
No production merge until real rendered captures at 320, 390, 768, 1280 and 1440 widths; 200% zoom; keyboard, touch and contrast checks; mobile performance; existing browser, PWA, analytics and game checks pass. Initial implementation is not a visual approval. No additional CI workflow is introduced.

## Rendered visual review
Combined CI at `81ba1bc` passed (full acceptance, fast checks, security). Run [46311185537](https://github.com/CartShift/pileheads/actions/runs/46311185537) produced 69 archive entries. Inspected actual desktop/tablet/mobile homepage, public routes, lobby, profile and local arena captures. Three concrete defects: the crew ribbon inherited a desktop max-width, active Play text had red-on-red contrast in the lobby, and six navigation links were laid out as five plus one on narrow screens. Also found that optional installation/download controls delayed mobile game mode selection, and the desktop shop poster had a large unused area. Correct those in place; add geometry/contrast regression assertions. Installation and offline functions remain intact and follow the play options. No new raster art or dependencies. The physical packaging remains a concept; no commerce availability is changed.

The updated commit requires its own CI and screenshot confirmation. The marketing gameplay captures are the previously approved immutable RC3 assets; refreshing those to match the current arena is a separate asset-production task. Do not claim final visual acceptance solely from test results.
