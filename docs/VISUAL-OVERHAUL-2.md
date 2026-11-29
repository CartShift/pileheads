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
- Review the independent scene-motion PR #265 before integration; keep its motion semantics.
- Reconcile competing stylesheet rules and establish a single owner for each surface once the visual direction is accepted.

## Acceptance
No production merge until real rendered captures at 320, 390, 768, 1280 and 1440 widths; 200% zoom; keyboard, touch and contrast checks; mobile performance; existing browser, PWA, analytics and game checks pass. Initial implementation is not a visual approval. No additional CI workflow is introduced.
