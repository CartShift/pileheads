# Stack modernization — December 2026

Base e18fcd7. Preserve Next 16.4.6/static export, React 19.3.1, official 58-card deck and authoritative WebSockets. Exact lockfiles: Motion 14.14.0, TypeScript 7.0.2, React Compiler 1.0.0, Node types 26.6.11, ws 8.23.1, jose 6.2.19, Neon 1.2.2. Node 26.x in both manifests and GitHub CI; CircleCI fallback uses available 26.13.0. Vercel selects Node via root engines.

Compiler annotation pilot: achievement collection only. Preserve native View Transitions/WAAPI; suspend hidden decorative work without changing navigation or gameplay. New browser regression covers hidden navigation.

Node 24 initial candidate: locked installs, typecheck, production build (28 pages), most deterministic tests passed; old ws pin assertion corrected; overall run timed out. Node 26.14.0 checksum verified; updated types, realtime, 83 online assertions, local table timing and motion tests passed. Lock includes ARM64 and x64 native packages. Complete exact-head CI required.

CPU-only bot benchmark (`node scripts/bench-bot-decision.cjs`, 120 seeded games, ARM64): Node 24/26 choose p95 1.656/1.691 ms, p99 5.765/5.866 ms, max 1568.730/46.351 ms; scheduler p95 .547/.627 ms. 10118 choices, 10496 schedules per run. Outliers may include GC/device scheduling. No browser timing or measured speedup claim. Workers not justified by typical cost; profile real browser long tasks before revisiting.

Release gate: existing locked install, full core/browser, security, database and realtime checks; inspect launch metrics/screenshots and verify deployed revision and live smoke. No new infrastructure.

## CI evidence
Candidate 1b74da7: fast checks, full-core production build, both dependency audits, secret scanning and all three isolated PostgreSQL jobs passed. Browser acceptance was still running. Previous merged PR #319 full job 143414008457 failed on two matching BURN buttons; scope the reduced-motion fixture to one physical card in the player's hand without removing its play and overlay assertions. That baseline's throttled mobile LCP (home/play/rules/deck) was 6168/7044/6436/6760 ms, with CLS 0 on all four routes and play selection paint proxy p95 58.4 ms. These are lab metrics, not field performance. Compare the final candidate on the same CI profile; unrelated artwork/bundle improvements remain separate.

Browser infrastructure: run 46871053409 completed full-core on Node 26 and timed out during Playwright 1.56.1 Chromium extraction after a complete download. This matches the upstream regression microsoft/playwright#40724 and #40998 (fixed in 1.60+). Pin Playwright 1.65.1, update the browser cache key and cap browser setup at five minutes. No acceptance assertions removed. Revalidate on the new exact head; compare browser metrics with the browser-version change in mind.

Run 46879497967 on Node 26 and Playwright 1.65.1: installation, full-core, scene-motion (including hidden navigation), full tabletop/multiplayer, official 58-card scenarios, PWA and launch benchmark passed. Profile browser test stopped at a stale `under` lesson ID, now replaced with `down-five` and a production encoder/decoder fixture assertion. No unlock rules changed. Throttled mobile LCP (home/play/rules/deck) 6156/6840/6364/6776 ms, CLS 0 on all four, selection paint proxy p95 29.2 ms; mobile play JS 717072 bytes versus 716445 baseline. Browser version changed; no causal performance improvement claim. Mobile load performance still needs independent optimization. Complete remaining acceptance and realtime benchmark on final head before release.
