# 60-card balance experiment — 2026-12-01

Experimental only. No production changes. Baseline engine pilehead-1.7.0; 54 cards vs 60 by adding two each of GHOST, RESET, SKIP. Existing card identities retained, extra copies appended. Two-player SKIP omission retained (52 vs 56 cards). CLASSIC rules only. No other rule or bot policy changes. Same seeds and policy/starter rotation in each paired batch (1,000 + 2,000 distinct seeds per player count per variant; rotation restarts in second batch). Canonical bench-simulator.cjs, 1800-step observation cap, invariants checked per move. Actual execution in isolated JS runtime; no integrated browser/Node CI run. A larger run timed out and is excluded.

| Players | Baseline mean moves | Experimental mean moves | Baseline take events/game | Experimental take events/game | Baseline capped / 3000 | Experimental capped / 3000 |
|---|---:|---:|---:|---:|---:|---:|
| 2 | 131.1283 | 121.1707 | 16.9747 | 12.6553 | 0 | 1 |
| 3 | 148.4280 | 135.7623 | 18.5687 | 13.5167 | 1 | 0 |
| 4 | 165.9387 | 151.5320 | 21.8473 | 15.8263 | 0 | 1 |
| 5 | 185.0897 | 166.5667 | 25.7287 | 18.7103 | 2 | 0 |
| Equal-weight mean | 157.6462 | 143.7579 | 20.7798 | 15.1772 | 3 / 12000 | 2 / 12000 |

Mean observed moves -8.81%; ordinary take events -26.96%. Take event count excludes forced DUMP and blind failures. Invariant exceptions: none in completed benchmark batches. Capped games are not proven deadlocks. Too few capped outcomes to conclude improved termination.

Batch 1/2 p95 respectively: baseline 2p 292/296, 3p 295/307, 4p 357/333, 5p 377/366; experiment 2p 238/238, 3p 244/237, 4p 290/270, 5p 303/304. Do not average percentiles and call them pooled percentiles.

Reproduce with node scripts/bench-60-card-experiment.cjs (runner added separately; not yet executed in Node). Compare human playtests and isolate individual action increases before locking physical manufacturing specs. Keep production and print assets unchanged until owner decision. Four identical action cards still follow existing action-group rules (not numeric SLAM); multiple SKIP cards in one move still skip one seat under current semantics.
