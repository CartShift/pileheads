# PILEHEADS deck V9 — design specification and playtest plan

**Status:** proposal, not approved production artwork. 2026-11-30.
**Baseline:** V7.1 faces + V8 back. Preserve all approved illustrations, character poses, accessories, color identities, 54-card composition, IDs and rules. No production asset, sprite, gameplay or packaging changes in this document.

## Evidence and scope
- Visually reviewed all 16 faces in [the V7.1 mobile atlas](https://drive.google.com/file/d/1Aa65uV3Kq8nuc_IA3saai_laG1lNSVvv/view) and the [V8 back master](https://drive.google.com/file/d/12dM4rh7gm6YcA9M98dtbwoyVG106WedP/view).
- Rules cross-checked against packages/game-engine/src/rules.js (pilehead-1.7.0) and apps/web/components/card-view.tsx. Reference docs/pilehead-illustrated-deck.md.
- Visual findings are qualitative, not measured usability results. Full-resolution individual faces, printed stock and manufacturing tolerance have not been independently inspected.
- Objective: keep the joyful retro cartoon character identity while improving identification under overlap, rotation and small display conditions. Never change rank values or rules as part of artwork work.

## Face audit
| Face | Preserve | V9 experiment |
|---|---|---|
| 1 | Explorer, red index | Consistent index padding and rotated opposite index |
| 2 | Headphones, teal index | Same; contrast check |
| 3 | Chef, orange index | Darken index background if measured contrast fails |
| 4 | Explorer goggles, green index | Same index geometry |
| 5 | Vacation pose, purple index | Same index geometry |
| 6 | Runner, blue index | Rotate opposite index; distinguish 6/9 with underline or baseline marker |
| 7 | Skateboarder, yellow index | Primary pilot: dark ink on yellow or darkened yellow swatch, preserve art |
| 8 | Meditation pose, pink index | Same; contrast check |
| 9 | Aviator, brown index | Pair with 6 test, add direction marker if needed |
| 10 | Crowned duo, gray index | Fit two-digit index with optical rather than geometric centering |
| RESET | Blue, circular arrow character | Paired corner action marks, explicit short copy |
| GHOST | Teal ghost and cards | Paired marks, fix ambiguous copy that suggests playing another card |
| UNDER | Green arrow and 1–4 | Paired marks, make range explicit; retain illustration |
| SKIP | Orange clock | Paired marks, preserve existing meaning |
| BURN | Red flame and pile | Paired marks, explain extra turn |
| DUMP | Purple transfer scene | Paired marks, communicate counter opportunity and extra turn in guide |
| Back | Red/teal starburst, cream, logo | Compare current directional wordmark with truly 180-degree-symmetric branded alternative; no QR or serial differences on playable backs |

## Proposed layout system (all values are pilot targets, not manufacturer specifications)
- Poker-size trim 63 x 88 mm. Start with 3 mm bleed all sides (69 x 94 mm canvas) and 4 mm internal safe margin; use supplier dieline as authority. At 300 dpi approx. 744 x 1039 px trim, 815 x 1110 px including proposed bleed. Keep corners square in production canvas unless supplier instructs otherwise; cut-rounding is a finishing operation.
- Keep existing white border identity; test 2.5–3 mm visually consistent white rim against supplier cut tolerance. Bleed matching the outer paper/background; no transparent or black exterior corners.
- Number index bounding box target 12 x 15 mm from safe edge; consistent visual weight. Two diagonally opposite copies, bottom right rotated 180 degrees. Consider four-corner variants only if left-handed fanning tests show need; do not crowd art. Test 6/9 separately; directional labels cannot rely on color alone.
- Action index: same corner alignment and optical size as number indices, symbol + optional short label when space permits. Repeated inverted symbol in opposite corner. Use existing six visual symbols as starting points. Test overlap and contrast before finalizing geometry.
- Number cards: cream field, colored triangles, original mascot. Action cards: colored field, original hero mascot, high contrast title, compact readable instruction panel. Do not recolor the art to match new index colors without approval. Use existing headline styling as reference; typeset text/vector indices independently from raster illustrations when source separation is possible.
- Target contrast ratio 4.5:1 for functional copy and indices as a conservative design heuristic (not a legal claim about physical games). Check actual print proof, grayscale, color vision simulations, indoor lighting. No new rank or action should depend on color.
- Proposed corner system must leave room for digital selection/SNAP/SLAM badges; these are UI overlays, never printed as new card types.
- Back: compare exact rotational symmetry pixel-wise in candidate exports; avoid asymmetric wordmark, marked copies, orientation clues and narrow edge details. Current directional back is acceptable as a control, not a proven defect in gameplay. Alternative: two mirrored wordmarks rotated 180 degrees around a central symmetric pile emblem, or symmetric emblem without text; exact brand lockup requires review. Maintain matching face illustrations of backs only after design approval.

## Rule-accurate proposed copy (English; review with physical rulebook)
| Action | Copies | On-card text candidate | Guide clarification |
|---|---:|---|---|
| RESET | 2 | REMOVE THE LIMIT. | Any number can follow. |
| GHOST | 2 | KEEP THE CURRENT LIMIT. | GHOST does not alter the active numeric or UNDER restriction. No additional card is played merely because GHOST was used. |
| UNDER | 2 | NEXT NUMBER: 1–4. | Action cards remain legal. |
| SKIP | 2 | SKIP THE NEXT PLAYER. | Preserves the limit. Remove both SKIP cards from standard two-player setup. |
| BURN | 4 | CLEAR THE PILE. PLAY AGAIN. | Reset restriction; play again if still in game. |
| DUMP | 2 | GIVE THE PILE TO ANY OPPONENT. | DUMP itself is spent, not transferred. Recipient may use an existing hand DUMP to return transferred cards; whoever wins that exchange gets the next turn, subject to finishing. Without counter, original player continues. Optional endgame variant belongs in guide. |
Numbers 1–10 x4 = 40 cards; action cards 14; total 54. Number cards have no individual special power. SNAP applies only to freshly drawn matching numbers, before the next committed move; SLAM can interrupt with four matching numbers or complete a permitted top run. Explain mechanics in the guide, not new cards. Do not print unique marks on identical copies. Recheck wording and physical timing rules with rulebook before release.

## Pilot and decision gate
Create three sample designs (7, GHOST, BURN), each with:
- A: unchanged approved V7.1 control.
- B: minimal functional correction, retaining art and colors; inverted indices, improved contrast and corrected copy.
- C: alternative unified index system, using same artwork with slightly larger paired rank/action indices and consistent typography. No aesthetic rebrand.
Compare full-size, 50%, 25%, fanned with 12–16 mm visible edge, opposite rotation, grayscale, simulated color-vision differences, and on mobile. Also compare directional V8 against symmetric back concept, plus a 6/9/10 index-only strip.
Select by readability first, brand preservation second; do not promote any variant without review. If B and C perform similarly, choose B to reduce cost and preserve existing assets.

## Playtest protocol (proposed)
Recruit 8–12 participants, including new and experienced players; counterbalance A/B order. Use the same scripted cards, no hints. Record error rates, time-to-recognize, misread 6/9, action-rule comprehension, fan overlap, aesthetic preference and perceived quality. Target >=95% correct recognition and median <=1 second after familiarization; require no worse than control and fewer action misunderstandings. Small pilot is directional, not statistically conclusive. Record raw anonymous observations and conditions. Table test at approximately 1 m, typical indoor light, both hand orientations. Test in real games with 2 and 4–5 players; note SNAP/SLAM recognition and DUMP misunderstandings. No claims of passing before observed tests.

## Physical production
Request samples using actual supplier templates, 300–330 gsm as initial range, opaque core, smooth and linen finish options. Measure shuffle, handling, opacity, edge scuffing, color variation, cut offset, card thickness and box fit. Compare unit cost and MOQ before choosing. Use manufacturer color profile and proof; do not upscale web sprites for manufacturing. V7.1/V8 masters are the source; archive originals unchanged. Prepare a self-contained rulebook, optional QR for online tutorial, distinct retail barcode and QR on packaging only. Packaging dimensions, legal labels, age recommendation, duration and claims need confirmation; do not invent them.

## Release checklist
1. Retrieve individual high-resolution masters and create immutable versioned archive.
2. Build three pilot face alternatives and back symmetry comparison.
3. Review visual alternatives with owner; run recognition/physical playtests.
4. Apply selected system to all 16 faces; proofread all rules against engine and physical guide.
5. Export full-resolution manufacturer-ready faces/back, per supplier specifications; separate digital sprites and preview sheet. Verify dimensions, safe areas, duplicate counts, orientation and exact slot order (1–10, RESET, GHOST, UNDER, SKIP, BURN, DUMP).
6. Obtain physical sample approval, packaging/guide and price quote.
7. Update canonical docs, public gallery and digital assets in one controlled release; check mobile, print preview, sprite parity and visual regression. Preserve V7.1/V8 rollback.
8. No production changes until pilot decision gate is met.

## Open decisions
- Two vs four corners; index contrast and typography; whether to adopt a symmetric back; paper stock and finish; final text localization; packaging supplier. All proposed, not approved.
