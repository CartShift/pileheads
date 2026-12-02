# Stack modernization — December 2026

Base e18fcd7. Preserve Next 16.4.6/static export, React 19.3.1, official 58-card deck and authoritative WebSockets. Exact lockfiles: Motion 14.14.0, TypeScript 7.0.2, React Compiler 1.0.0, Node types 26.6.11, ws 8.23.1, jose 6.2.19, Neon 1.2.2. Node 26.x in both manifests and GitHub CI; CircleCI fallback uses available 26.13.0. Vercel selects Node via root engines.

Compiler annotation pilot: achievement collection only. Preserve native View Transitions/WAAPI; suspend hidden decorative work without changing navigation or gameplay. New browser regression covers hidden navigation.

Node 24 initial candidate: locked installs, typecheck, production build (28 pages), most deterministic tests passed; old ws pin assertion corrected; overall run timed out. Node 26.14.0 checksum verified; updated types, realtime, 83 online assertions, local table timing and motion tests passed. Lock includes ARM64 and x64 native packages. Complete exact-head CI required.

CPU-only bot benchmark (`node scripts/bench-bot-decision.cjs`, 120 seeded games, ARM64): Node 24/26 choose p95 1.656/1.691 ms, p99 5.765/5.866 ms, max 1568.730/46.351 ms; scheduler p95 .547/.627 ms. 10118 choices, 10496 schedules per run. Outliers may include GC/device scheduling. No browser timing or measured speedup claim. Workers not justified by typical cost; profile real browser long tasks before revisiting.

Release gate: existing locked install, full core/browser, security, database and realtime checks; inspect launch metrics/screenshots and verify deployed revision and live smoke. No new infrastructure.
