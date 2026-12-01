# Four UNDER cards experiment — 2026-12-01

Offline engine only; action SLAM included, classic rules, two-player SKIP omission, no other rule changes (multiple SKIP still resolves once per play). Two 1,000-seed batches per player count per finalist, same seeds across variants, policy/starter rotation reset per batch. First batch 20261128, second (20261128+Math.imul(1000,2654435761))>>>0. Cap 1,800 steps. First-batch 60-card comparator reused from earlier action SLAM report. 24,000 finalist observations, of which 20,000 newly executed, plus 4,000 new UNDER-only screening observations. No invariant exceptions. 18 targeted fixtures passed in isolated JS, including four added UNDER fixtures; no integrated CI/browser test.

| Players | 60 original mean | 62 all mean | 60 UNDER instead of SKIP mean | 60 original take/game | 62 take/game | 60 UNDER take/game |
|---|---:|---:|---:|---:|---:|---:|
| 2 | 122.284 | 113.603 | 113.603 | 13.023 | 10.732 | 10.732 |
| 3 | 139.178 | 130.318 | 127.529 | 14.420 | 11.922 | 12.280 |
| 4 | 154.613 | 145.287 | 144.465 | 17.006 | 14.671 | 14.950 |
| 5 | 167.560 | 161.651 | 157.840 | 19.680 | 17.352 | 17.499 |
| Equal-weight mean | 145.909 | 137.715 | 135.859 | 16.032 | 13.669 | 13.865 |

Caps per 8000: original 60 = 2, all 62 = 3, 60 UNDER = 1. Not proven deadlocks. Ordinary take excludes blind failures and forced DUMP. Under-only screening (56 cards) mean moves by seats 2–5: 122.339,138.154,157.207,171.526; one cap across 4000. The all-62 and alternative 60 have identical effective 58-card two-player decks. In second batch all-62 p95 by seats: 215,221,270,297; original 60: 236,251,275,314. No pooled percentiles calculated.

Reproduce via exported run(games,variants,firstSeed) in scripts/bench-action-slam-experiment.cjs, e.g. variants = [['60',['reset','ghost','skip'],true],['62',['reset','ghost','skip','under'],true],['60-under',['reset','ghost','under'],true]]. All 62 means 40 numeric plus four each RESET/GHOST/SKIP/UNDER/BURN, two DUMP. Alternative 60 retains two SKIP. More UNDER appears promising; 62 not unambiguously superior to alternative 60. Human playtest before locking manufacturing. No player-facing preview or production changes.
