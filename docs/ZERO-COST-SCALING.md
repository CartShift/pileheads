# PILEHEADS — Zero-additional-cost scaling
Status: implementation in progress; owner constraint: EUR 0 additional monthly spend until recurring real usage and explicit approval. This is a hard development constraint, not a promise of unlimited free production capacity.

## Cost policy
- Do not purchase services, upgrade plans, activate metered billing, add paid CI or change provider spending settings without explicit owner approval.
- Do not run load tests against production, previews backed by shared databases, Neon, Vercel, or any internet endpoint. Heavy tests use loopback and disposable local PostgreSQL only. No production credentials.
- Existing CI and preview builds can consume quota; check remaining allowances before opening heavy PRs or dispatching workflows. Stop rather than trigger paid overages. Do not equate public-repository CI with free third-party runners.
- If the commercial use policy of a provider requires a paid plan, stop commercial activation on that provider until approved; traction does not override terms.
- Record actual plan, quota, billing guard and observed usage before capacity claims. Alerts are not guaranteed hard caps.
- Keep local single-player fully functional when multiplayer admission is restricted. Prefer preserving running games over new rooms when capacity is exhausted.
- Paid infrastructure or migration requires a cost comparison, measured bottleneck, rollback plan and owner approval.

## Baseline (main eaf5de3)
Vercel static frontend and Node HTTP/WS functions in fra1; Neon-backed authoritative revisions. Older ARCHITECTURE.md describes the Render topology, which remains a compatible runtime, not the current canonical deployment. See MULTIPLAYER-LATENCY.md for 2026-11-28 production samples (20 sequential moves, not a load test).
The hub caps connections at 200 per instance and room peers at 20; polls active rooms at 750 ms, idle at 2500 ms, checks scheduler every 250 ms, batches at most 100 room codes. HTTP state snapshots are seat-private. Cross-instance room copies may multiply polling work. Database heartbeat writes, rate-limit counters, JSONB room mutation and member lookups need measurement. Do not weaken privacy, CAS, deadlines, expiry, quotas, hidden-card handling or SNAP/SLAM ordering to save resources.

## Offline analytical baseline
Run `node scripts/scale-model.cjs` or `node scripts/scale-model.cjs '{"players":10000,"seats":4,"replicas":2,"activeFraction":0.5}'`. Run `node tests/pilehead-scale-model.cjs` for arithmetic regressions.
Default: 4 human seats, one move per 10s, 4 peak hours/day, 30 days, all rooms active, one room copy, 8s heartbeat assumption, 4KiB snapshot assumption. At 10k CCU: 2500 rooms, 250 moves/s, ~3333 room checks/s, up to 1000 move-triggered snapshots/s, 50 instances minimum under the 200 connection cap if one socket/player. This is not a measured provider instance count. Batched SQL lower bound assumes full batches; upper bound assumes each check requires a query. Actual scheduler, distribution, client coalescing, deadline handling, reconnection, presence and traffic change the result. No currency estimate until observed resources and verified tariff.
Measure cost per 1000 player-hours once actual usage is available.

## Execution and release gates
1. [x] Offline model and arithmetic regression; exact model/test Git blobs independently verified and executed with local Node 22.16.0 (PASS). [ ] rerun in the repository's Node 24 acceptance environment.
2. [ ] Instrument sampled aggregate counters: command/query count and duration, response bytes, active peers and rooms, revision lag, rate-limited/reconnect counts, DB time, event-loop lag and RSS. No tokens, cards, room codes or user IDs in logs; no paid telemetry.
3. [ ] Run local real WebSocket harness (implemented in scripts/bench-realtime-local.cjs), then actual local PostgreSQL API load; 100/500/1k/5k/10k CCU only as local hardware permits; spike, soak, recovery, simultaneous SNAP/DUMP and reconnect. Record test hardware, durations, errors, p50/p95/p99, query and write counts; no production load.
4. [ ] Reduce heartbeat write amplification and redundant snapshot reads; maintain seat presence transitions and 25s offline cutoff. Verify multi-tab, away, reconnect and expiry. Measure before/after rather than assuming savings.
5. [ ] Prototype event transport locally behind a feature flag; evaluate transactional outbox / LISTEN-NOTIFY (direct session connection, not HTTP or transaction pool). Persist before notify; handle loss, duplication, reconnect and revision gap through bounded reconciliation. Do not activate a persistent cloud listener that prevents scale-to-zero without cost evidence. Preserve current transport fallback.
6. [ ] Evaluate seat-private deltas only after payload measurement; versioned full snapshot recovery, no hidden-state broadcasting, compatibility with existing clients and PWA.
7. [ ] Add admission control, bounded backpressure, reconnect jitter, circuit breaking; test overload without dropping committed moves. Keep local play available.
8. [ ] Benchmark existing hosting vs local persistent Node and optional room-actor prototype; no paid trials or migration. Evaluate provider terms and realistic quota at recurring usage.
9. [ ] Establish free-tier capacity and SLO evidence. Proposed EU warm targets p95 command <=200ms and opponent update <=350ms, error <=0.1%, headroom 30%; not demonstrated. Capacity threshold based on measurement, not guessed CCU.
10. [ ] Owner-approved budget gate: recurring usage measured over at least 14 days (proposed observation window), sustained approaching quota/latency/error limits, alternatives compared, explicit approval. No automatic upgrades.

## Rollback and scope
No new runtime dependencies, DB schema, environment variables, credentials, deployment configuration or provider account changes for the initial model. The first heartbeat guard is independently revertible; full regression and local PostgreSQL semantics must be checked before release. Do not mark the overall roadmap complete based on a model or unit test.

## Local transport benchmark
After the existing locked dependencies are installed, run `node scripts/bench-realtime-local.cjs 100 5 4`. Optional larger manual runs: 500, 1000, 5000 or 10000 clients only on capable local hardware. No host/URL option is accepted; each hub binds only to 127.0.0.1 and uses synthetic in-memory authentication and revision data. Measures real WebSocket notification convergence, query batch count, simulated room checks, process memory/CPU and event-loop delay. It does not execute rules, HTTP commands, real PostgreSQL, actual provider instances, or full snapshots. All hubs share one process; this is a transport benchmark, not an infrastructure capacity test. No automated stress job is added. Run existing two-hub latency and online regressions separately. The benchmark remains unexecuted until dependencies are available locally.

## Verification record — 2026-11-29
Local Node 22.16.0 executed the exact two Git blobs (model 2dfb292cbcc53bbb4b0c228c9f5406e14bf5383c; test d94af293d0749d3c07f920a41d529522e1ca2f88). All arithmetic assertions passed. The default CLI ran all five scenarios. At 100/500/1000/5000/10000 players the model yields 33/167/333/1667/3333 room checks per second (rounded). At 10k CCU with the stated 4KiB snapshot and peak-hour assumptions, move-triggered snapshot payload alone is ~1648 GiB per 30 days, excluding protocol overhead and heartbeats; this is a scenario, not measured bandwidth or provider spend. Neon organization reports Free; remaining quotas and Vercel/Blacksmith billing allowances are not confirmed. No new services, plan changes, manual cloud load, CI dispatch or merge. Local environment cannot resolve GitHub or install ws; full repository tests, real hub benchmark and PostgreSQL regression remain open. Keep branch isolated until the cost and regression gates pass.
