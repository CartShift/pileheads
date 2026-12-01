# Production artwork review (historical RC3 and current deck)

**Current artwork source:** [V12.3 digital sync](DECK-V12.3-DIGITAL-SYNC.md). The dated RC3 artwork references below are historical. The packaging concept and physical manufacturing approvals remain separate.

Status: review only, no commercial or live deployment approval. Source-of-truth: [Drive production plan](https://docs.google.com/document/d/17L3mSKtd_aHKT33YhftWkiiyxgpNnofo/edit) and [release workspace](https://drive.google.com/drive/folders/18BFs-pmcY_YbpJFHYQFHSdVl35WhnIu6).

## Current packaging design decision — V11 (2026-11-30)

**Owner-approved visual concept; not print-ready artwork.** [Exact reference](https://drive.google.com/file/d/1fcBU_oOV2RizN5jwG2-QIrDxO95VJO-S/view) (SHA-256 `555bc2cd73806e756de3fd46f42980a41671e08bbac94cf6bcf51309c8e86c7c`). Supersedes earlier packaging directions V9/V10, not existing production binaries. Preserve the approved original RC3 front master pixel-for-pixel, rather than copying the generated front in the concept.

- Rebuild back and QR side from real source assets: [official logo](https://drive.google.com/file/d/1ktYsWollnFkOAZVeBlAwFt11NG8619is/view), [V9 number masters](https://drive.google.com/drive/folders/1zYMzOJj8Cf4Me9ma7Crw41H41meIpT9Y), RC3 action masters. The [complete deck review bundle](https://drive.google.com/file/d/1Lbc4plNM_rsXyrS1jZYUlW23XvySyP8Z/view) combines these with V8 back; physical approval is separate.
- Keep the approved composition: red outer frame, cream inner border, deep teal panels, yellow comic bursts, bold MAKE YOUR MOVE. headline, authentic 2/BURN/GHOST fan, short descriptive copy, brand and reserved GTIN area. Side: official logo, PLAY ONLINE callout, high-contrast QR and readable domain.
- Generate the real QR for `https://pileheads.com/try`, per [physical QR strategy](PHYSICAL-QR-STRATEGY.md); no generated QR or barcode, no invented GTIN. Four-module quiet zone and physical scan tests are mandatory. The earlier 22 mm prototype spine conflicts with the initial 25–30 mm QR size target: resolve against the supplier's actual dieline and test at actual size; if needed seek approval for alternative placement. No claim of scan readiness.
- Preserve other approved panels unless a necessary technical fit adjustment is approved. Retain all previous concepts and binary artifacts. Final manufacturer dimensions, bleed/ICC, box fit, genuine barcode, legal/manufacturer copy and printed proof are outstanding. No public mockup replacement or deployment until authentic reconstruction is reviewed.

## Import
Download the original three ZIPs into a single local directory:
- [Sprites](https://drive.google.com/file/d/18WYN7vxM1mwx6Zswh2r3Kz4FxSQw2Dyj/view)
- [Individual digital cards](https://drive.google.com/file/d/1uiXSseSxD2x0368l_fjrE2TjiSVRiGea/view)
- [Website assets](https://drive.google.com/file/d/1vx5Vpx2q5w5DmSTT2GP7xoamDmv13UKV/view)

From this review branch, run `python3 scripts/import-production-rc3-art.py /path/to/archives`. Inspect the dry run, then repeat with `--apply`. The importer checks whole archive hashes, entry hashes, WebP dimensions and known old sprite hashes, preserves historical paths and the 1008x1420 legacy sprite dimensions, updates cache markers and test digests. It intentionally does not touch the geometry-only stack-sheet.webp or change game rules. The RC3 importer supersedes the older RC1 importer. It adds 4 packaging panel exports to the 9 card assets. No imports are performed by this commit.

## Acceptance checklist
- [ ] Import files into this branch; inspect all 16 sprite cells, both back assets, visual white border and print scale.
- [ ] Run npm run test:pilehead-art, npm test, npm run build, npm run test:web and npm run test:integrated.
- [ ] Desktop and mobile real browser review of official homepage, game, gallery, print, all themes; verify cache-busted assets, no clipping in dense hands, and same directional back on every relevant surface.
- [ ] Capture fresh real gameplay screenshots (the current homepage uses version-labelled V7 browser acceptance captures; don't substitute illustrations for real screenshots).
- [ ] Separately approve favicon, app icon, maskable and open graph image; adjust metadata and test actual shares. Do not silently publish candidates.
- [ ] Review action text, particularly GHOST, BURN and DUMP. The engine is canonical; DUMP card itself is spent, only the previous pile transfers, eligible preexisting hand DUMP may counter, recipient takes next turn on successful counter. If they keep the cards, attacker retains repeat turn if active. Final Duel erosion occurs only on original transfer.
- [ ] [Motion and Sonic RC3](https://drive.google.com/file/d/1yasKZCM5dhTmteMeYb4LozOfxvtYVEml/view): all 14 videos decoded successfully; 26 source audio files unchanged. These are review concept renders, not gameplay recordings. Verify actual event binding, mute, reduced motion, runtime privacy, and audio usage rights separately.
- [ ] No changes to main, deployment, or retail status until approval and checks.

## Open physical and brand gates
Native vector trace is approximate; keep approved raster primary. RC3 caption typography, retouched front packaging visual sign-off, typography/color sign-off, manufacturer dieline/stock/ICC/physical proof, real photography, trademark and legal marking clearance remain open. No factory-ready status is implied by RGB proofs.

## RC3 binary integration
The 13 mapped paths are integrated in a single review-branch commit. The 11 unique Git blobs were verified against the local RC3 exports. Cache versions and SHA-256 regression assertions are updated together. CI, browser review and live deployment remain separate gates. The importer remains available for reproducibility; it need not be rerun on this commit.


### RC3 web delivery optimization
Both in-game backs use the identical 504px V8 source export (the brand invariant requires byte equality). Mobile and desktop web sheets use separately pinned, quality-85 WebP derivatives at unchanged 800×1120 and 1200×1676 dimensions, 229138 and 425742 bytes, below existing 250000 and 450000 byte budgets. Download these alongside the ZIPs for repeatable import: [mobile](https://drive.google.com/file/d/1NGqYSkY_lVHr79O5VknmCrCjzRd5LbXS/view), [desktop](https://drive.google.com/file/d/1yVlC_-NwrMhhkL-1IjRC3TOj1PymH-_G/view). Master archives remain unchanged. The first fast CI detected the byte-equality invariant; this correction preserves it rather than relaxing the test.


## RC3 digital release — 2026-11-26
- PR #130 merged as ef96dade9ec2187514663c4fd1f0978bc2a12083; full CI passed https://github.com/CartShift/pileheads/actions/runs/45902369485; main fast CI passed; Render live smoke passed https://github.com/CartShift/pileheads/actions/runs/45903195945 (commit, websocket, Neon, homepage and React).
- Genuine current illustrated-deck local bot gameplay captured in Chromium with the existing brand scenario at 390, 768 and 1280px, exported to WebP widths 321, 507, 731. All three images were visually inspected before committing; no generated UI or private room data. Capture-only run https://github.com/CartShift/pileheads/actions/runs/45903419629. The temporary capture instrumentation is not included in this branch.
- Homepage uses new RC3 screenshots and exact image dimensions; prior V7 captures preserved. Sharing metadata points to actual desktop gameplay; the existing approved-raster favicon stays, rather than automatically promoting the unapproved symbol or physical product mockup.
- Physical proof, printer specifications, final identity/vector visual approval, legal clearance, native app assets and genuine physical product photography remain independent commercial-release gates.
