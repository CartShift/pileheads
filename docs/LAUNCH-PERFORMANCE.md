# Launch performance baseline
Run `node tests/stack-launch-performance.cjs` after the integrated build and pinned Playwright setup, or run normal full browser CI. No external service, paid provider or user tracking.
- Four public routes in fresh browser contexts: homepage, play lobby, rules, deck.
- Desktop local and simulated mobile (390px, 1.6Mbps downstream, 100ms latency, 4x CPU slowdown). Collect LCP, observed layout shifts, TTFB, DCL, load, transfer, encoded bodies, JS bytes and request counts.
- This is a report-only baseline for performance; hard fail on horizontal overflow, uncaught client errors and third-party requests before consent. Existing asset-size budgets remain enforced by the integrated tests.
- Report `artifacts/next/launch-performance.json` is uploaded by existing full CI. LCP 2.5s, CLS 0.1 are targets, not a claim about real devices or field percentiles. CLS here is total observed unexpected shifts, not the field session-window algorithm; INP is not measured. Run real devices and field measurement only after appropriate privacy review.
- Use initial evidence to prioritize image loading, JS splitting and local font delivery. Do not remove useful content or weaken tests to meet a budget.

## Initial baseline (PR #155)
Mobile LCP ms: home 2236, play 2176, rules 2032, deck 9688. CLS: .0385, .1395, .0019, .0019. Deck loaded the full master sprite. Use pinned optimized mobile/desktop sheets, early font preload and avoid prefetching adjacent public routes. Re-measure rather than assuming improvement. Record layout shift sources to identify remaining movement.

## Second baseline (#157)
Mobile LCP ms: home 2340, play 2296, rules 2288, deck 5292. Deck improved 45%; lobby CLS unchanged .1395, shift sources indicate wrapping navigation. Third iteration: individual lazy-loaded WebP cards generated from the official master with fixed dimensions and responsive srcset; fixed mobile navigation grid. Verify again; no quality change to canonical assets.

## Third baseline (#159)
[CI evidence](https://github.com/CartShift/pileheads/actions/runs/45916949496), head 8aefbaca27addf2091e748556e8a5def8284f7df. Mobile LCP ms: home 2352, play 2308, rules 2284, deck 2280. CLS: .0385, .0068, 0, 0. Deck LCP improved from 9688ms to 2280ms (76.5%); lobby CLS fell from .1395 to .0068. No page errors, horizontal overflow, or third-party requests in this run. Four routes met lab targets in this run. Do not infer field performance from it; INP is unmeasured. Use these measurements to investigate future regressions; retain existing hard safety checks and asset budgets. Production #159 uses the new individual art URLs.

## Current optimization pass (2026-12-02)
Baseline main c53b255; [#322 final CI](https://github.com/CartShift/pileheads/actions/runs/46906623657): mobile LCP home/play/rules/deck 6156/6888/6376/6868 ms, CLS zero, play selection paint proxy p95 29.9 ms, play JS 717072 bytes. Desktop LCP 116/56/128/120 ms. Compare with same browser/network profile; do not treat as field CWV. Old #159 baseline used an earlier design and browser.

This candidate removes full-atlas downloads from homepage decorative faces and interactive examples by reusing the generated official per-card WebPs; disables implicit SceneLink prefetch unless explicitly opted in; adds resource breakdown and no-atlas browser regression. Keep layout, original deck art and all interactive content. No claimed speedup before CI comparison.

Follow-up priorities and boundaries: integrate existing #309 lobby performance, #323 engineering hardening and #271 consented gameplay metrics against current main rather than duplicate them. Profile global CSS and GameTable dependency graph before splitting route styles or engine to preserve cascade, resume, invites, offline caching and input timing. Live smoke uses disposable room only; compare warm EU ack and opponent delivery against documented targets; no transport/provider rewrite without evidence. Keep consent unchanged; no new tracking or paid services. Opt-in compiler expansion and offline payload changes require measured benefit and existing offline integrity tests. Launch on real devices, gather consented playtest feedback and use first-game metrics before further expansion. Full browser acceptance and production visual review pending.
