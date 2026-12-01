# Action SLAM balance follow-up — 2026-12-01

Owner clarification: four matching special cards may SLAM just like four matching numbered cards. Previous 24,000-game results did not implement that rule. Offline experimental engine now matches faces by rank or action, allows complete four-card interrupt and completion of consecutive pile runs, including legal hand/up bridge. Ordinary fourth matching action burns the pile; burn supersedes SKIP, with no extra skip. BURN ordinarily burns immediately; DUMP still resolves normally (only two copies). SNAP remains numeric-only; two-player SKIP omission unchanged. Full-four interrupt still requires nonempty pile, as existing numeric SLAM does. No production changes.

Executed 14 targeted fixtures (four held, bridge, 2+2 pile completion where legal, normal fourth action); all passed. Saved runner also smoke-tested in isolated JS (14 fixtures plus 8 games). No full Node CI or live UI verification.

Screening: 400 games per seat count per variant (9,600 executions); baseline old SLAM, each individual increase, RESET+GHOST, all three. Confirmation: 1,000 per seat count per variant (12,000 executions), with corrected SLAM in all three configurations. The first 400 seeds overlap; do not sum these as independent matches. Same original seed 20261128 and canonical policy/starter rotation, 1,800-step cap, classic rules.

| Players | 54 mean | 58 mean | 60 mean | 54 take/game | 58 take/game | 60 take/game | 54 p95 | 58 p95 | 60 p95 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|2|129.608|122.425|122.425|16.692|12.983|12.983|292|250|250|
|3|145.088|135.503|139.499|18.169|14.428|14.386|295|257|251|
|4|164.440|150.094|155.923|21.497|17.250|17.229|357|289|295|
|5|186.855|169.886|167.175|26.031|20.696|19.699|377|327|290|

Caps: baseline 1/4000 (five players), 58 and 60 each 0/4000. No invariant exceptions. Ordinary take excludes blind failures and forced DUMP. Not evidence of zero deadlocks or human fun. 58 and 60 have identical two-player effective deck and outcomes. Screening suggests RESET contributes most consistently; GHOST and SKIP alone mixed by seat count; only a screening sample. No complete factorial interaction study. 58 is faster on average; 60 has slightly fewer ordinary takes and better 5-player tail. Keep both candidates for real playtesting; do not change production or print specification yet.

Reproduce via scripts/bench-action-slam-experiment.cjs. Experimental engine is confined to offline runner; no player-facing preview has been deployed. UI and online protocol would need explicit versioned integration and acceptance before offering human multiplayer.
