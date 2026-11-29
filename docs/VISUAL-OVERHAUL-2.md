# PILEHEADS visual overhaul 2.0

## Direction
Editorial game-publishing art direction: official art is the hero, cream printed paper is the quiet reading surface, deep teal anchors the world, red is reserved for primary action. Prefer composition, contrast and typographic scale over repeated bursts, bevels, borders and shadows. The desktop hero uses an asymmetric poster layout; mobile keeps a stacked title and independent illustrated scene. This is a deliberate departure from the centered V8 title arrangement, not a literal recreation of the reference. No new card or mascot art.

## Initial implementation
- Homepage: asymmetric title/scene, one primary CTA, calmer navigation, factual play information, less ornamental crew strip, open editorial comic panels and restrained chapter backgrounds.
- Shared shell: quieter lobby mode cards and player profile surfaces.
- Canonical responsive art sources, seven mascot layers, pause/reduced-motion, semantic headings, tracking, links, consent and game preview remain.
- No dependencies, network requests, commerce changes, rules changes, new animation library or paid services.

## Remaining work in the coordinated overhaul
- Capture and review actual desktop, tablet and mobile previews; refine mascot composition and text hierarchy using real screenshots rather than mockups.
- Review full public rules, deck, shop, profile and lobby journeys for typographic/spacing consistency; replace inherited style debt instead of accumulating overrides.
- Tabletop, turn feedback, waiting/reconnect and results: maintain game geometry and accessible state signals while introducing restrained materials and motion; validate SNAP, DUMP, bot and multiplayer rounds.
- Review the independent scene-motion PR #265 before integration; keep its motion semantics.
- Reconcile competing stylesheet rules and establish a single owner for each surface once the visual direction is accepted.

## Acceptance
No production merge until real rendered captures at 320, 390, 768, 1280 and 1440 widths; 200% zoom; keyboard, touch and contrast checks; mobile performance; existing browser, PWA, analytics and game checks pass. Initial implementation is not a visual approval. No additional CI workflow is introduced.
