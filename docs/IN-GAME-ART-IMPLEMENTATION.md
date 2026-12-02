# In-game art: Game Experience 5 extension

Status: first source candidate, not runtime or visually accepted.

## Scope
Extend the existing ArenaSurface, MoveTheater, card-native controls and opponent portraits. Canonical card illustrations, engine, protocol, timers, audio cursor and action semantics are unchanged. Reuse Pile City mascots, existing result illustrations, and existing scene and round motion. The 58-card under-five art is now also used for opponent face-up miniatures; legacy saves remain compatible.

## Asset direction
- InkGlyph: reusable inline vector art for all committed cue kinds including counter-dump; same glyph vocabulary for card-native SNAP/SLAM and active under limit.
- EffectInk: bounded peripheral ink, leaving the central card readable; dedicated flame, impact, motion and ghost silhouettes. Existing event cursor and animation duration own lifecycle.
- Arena: engraved perimeter and printed draw marker; do not increase mobile card layout footprint.
- Characters: existing four mascot assets plus public-state rings/muted styling. These are not new facial expressions or a gameplay signal. No hidden hand faces.
- Results: existing victory/defeat artwork retained rather than duplicated.

## Follow-up production art and verification
- [ ] Inspect original assets at actual mobile sizes, capture live before/after in 2–5 seats.
- [ ] Author consistent expression sheets using approved character references (four characters, up to six expressions each); replace provisional mood treatment only after review.
- [ ] Refine vector silhouettes and arena composition after device review; add custom illustration for waiting/deal only where existing assets cannot serve.
- [ ] Verify all committed cues, SNAP+BURN, counter-dump, 5 DOWN, card-native interrupt controls, reduced motion, forced colors, resize/reconnect and offline.
- [ ] Run existing integrated build, core and browser acceptance once. Measure input acknowledgement, frame pacing and payload delta. Verify final production SHA after merge.

No added libraries, network dependencies or runtime authority. Inline art remains decorative; text and accessible controls stay intact.

## Second source slice
- Inspected the canonical seven-mascot atlas. Retain the approved portraits and use original comic reaction accents at the relevant bot seat; no new facial-expression sheets are claimed.
- Seat accents derive only from committed public events, use the existing MoveTheater cursor, and settle with its lifecycle. They cannot intercept clicks.
- Move the illustrated action glyph into its caption so the active card remains readable; remove redundant mascot decoration from event captions.
- Add a small illustrated waiting seat, stock-deal burst tied to the existing round cue, and escaped-result pennant.
- Fix the editorial portrait ownership assertion to distinguish device-player-card controls from decorative imagery. Identity customization intentionally shows the equipped portrait in preview and choices.

## Editorial art ownership repair
Browser acceptance exposed public pages borrowing the lobby DJ, hero and homepage Zen portraits. Preserve the unique mascot owners. Deck uses the authentic canonical back; strategy and comparison get distinct explanatory ink SVGs, rather than a duplicated mascot or fabricated deck face. The ownership test now includes the new SVG motifs.
