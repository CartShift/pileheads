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
