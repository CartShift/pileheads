# V12.3 — current deck artwork

## Canonical source
- [17 master PNGs and QA](https://drive.google.com/file/d/1AAX0xx1D2tRZtU3HuqpZkU78ZW9bPKjw/view)
- [Complete deck comparison](https://drive.google.com/file/d/1nYHlClJ2fDJBKFQHEm_-ttlQs6yyoQON/view)
- [Lossless A4 visual proof](https://drive.google.com/file/d/1UR5dZkyoHtSAGPhcV7GRa0mMN-ecTtU2/view)
- [Digital asset manifest](deck-v12.3-asset-manifest.json): archive hash, individual source hashes, slot order and exact derivative hashes.

Every master is 1071 × 1496 RGB/sRGB, with 34px white border. All 17 master hashes verified against the archive. Every sprite uses the canonical 4×4 order, 10 numbers and six actions. Existing cell sizes retained; preserve master ratio inside cells. Back art pixels unchanged from V11; retained existing optimized back files to avoid needless re-encoding. Original/geometry/studio compatibility modes now show the same canonical raster art, not old geometric or vector faces; preference identifiers and gameplay retained. The explicitly experimental under-five variant stays separate.

| Variant | Dimensions | Bytes |
|---|---|---:|
| Compact and fallback | 1008 × 1420 | 438628 |
| Large | 1600 × 2236 | 891656 |
| Desktop | 1200 × 1676 | 433238 |
| Mobile | 800 × 1120 | 249108 |

## Surfaces
- React gameplay, drag and mini faces; legacy game, gallery, print and fallback sprites.
- Home, lobby, move examples, public card gallery, rules, strategy, shop, press and share previews.
- Individual responsive public face images and the social card are generated from the same large sprite by existing prebuild scripts.
- New build-time tabletop illustration and play-higher diagram use the same sprite. Homepage and press no longer present obsolete RC3 screenshots as current gameplay. The replacement is labelled an illustration, not a genuine gameplay capture. Historical images are retained in git; fresh genuine gameplay photography/capture is a separate task.
- Front cache marker production-v123, including the offline PWA asset inventory. Existing unchanged backs keep their previous cache marker.
- Packaging front, side and top are existing concept/mascot art (not screenshots of the card faces). Independent character illustrations and logo are not changed. The actual retail box, rulebook, Brand Book, already exported or distributed marketing artwork, supplier packs and print-ready dielines require separate reconciliation. No manufacturing approval or physical product claim.

Local verification: all master/derivative hashes and sizes verified; derived-art script executed with sharp against the current sheet and unchanged back design, output inspected. Full repo CI and live deployment verification are separate gates.
