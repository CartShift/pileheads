# Real-time scaling and infrastructure decision record

Status: incremental implementation; no provider migration or paid dependencies approved.
The production baseline is Vercel + Neon. The persistent Node runtime is an alternative, not a second production requirement.

## Decisions

- Keep Next.js/React/Motion, the shared game engine, Node, PostgreSQL and the PWA.
- Preserve server-authoritative revision commits, seat-private HTTP views and authenticated WebSocket invalidations.
- On a persistent process, publish revisions directly after successful authoritative room responses. Reconciliation remains the recovery path.
- On Vercel, HTTP and WebSocket invocations may live in different instances. Direct in-process delivery alone cannot solve cross-instance latency.
- Do not increase polling frequency, introduce Redis, or provision a paid server without evidence.
- Consider a persistent Node deployment with a database-backed event channel (e.g. transactional PostgreSQL NOTIFY plus reconnect reconciliation) before adopting another service. Validate session-mode connectivity, notification delivery after commit, reconnection, regional latency and database compute cost first. Do not treat LISTEN as a durable queue.

## Measurements

The hub exposes process-local aggregate counters via getStats(). Set PILEHEAD_REALTIME_METRICS=1 only if periodic aggregate operational logs are wanted; default is off. Counters are cumulative since process start, not global. Compare deltas between samples. No room codes, sessions, card data or player identities are included.

- connections/rooms, accepted, authenticated, capacityRejected, backpressureTerminated
- directInvalidations and reconciledInvalidations count socket deliveries, not distinct moves
- reconcileQueries, reconcileRooms, reconcileFailures, reconcileQueryMs, reconcileMaxQueryMs and skippedTicks
- reactionsDelivered counts socket deliveries

Run the local synthetic WebSocket load harness with existing dependencies:
```sh
npm ci
node scripts/bench-realtime.cjs --connections=100 --hubs=1 --rounds=10
node scripts/bench-realtime.cjs --connections=1000 --hubs=5 --rounds=10
```
The harness uses mock persistence and real loopback sockets, never a deployed site or database. It reports direct and cross-hub notification latency, delivery failures and reconciliation counters. It cannot certify real-world latency, database throughput or operating cost. The 200 socket limit per hub is a safety cap, not measured capacity.

## Release and scaling gates

1. Run existing CI plus the local harness; record the exact revision and environment.
2. On staging, measure end-to-end action-to-opponent-state latency (including HTTP view fetch), reconnect recovery, concurrent SNAP/SLAM arbitration, privacy and failure recovery. Initial target p95 <=150 ms in the intended region is aspirational, not an SLA.
3. Compare active/idle room query counts, database compute time, function duration, and cost per player-hour using actual provider usage. Keep real load tests explicitly bounded and off production until approved.
4. Evaluate a persistent event-driven path if p95, disconnects, or cost fail the agreed budget. Preserve revision reconciliation and HTTP fallback even if event notification is adopted.
5. Increase load in stages, 100 / 500 / 1,000 / 5,000 / 10,000 simulated connections; do not claim capacity until tested with realistic persistence and traffic.
6. No hosting change, new infrastructure, or paid plan activation in this increment.

## Optional PostgreSQL notification pilot

Apply `db/room-realtime-notify.sql` only to a disposable/staging database first, using its schema owner. Configure `PILEHEAD_REALTIME_DIRECT_URL` only on the persistent Node server, with a direct (not transaction-pooled) URL for the **same database** as the room API. This starts one reconnecting listener per process. Leave unset for the existing behavior. It is not enabled on Vercel. PostgreSQL notifications are visible to other database users; the payload is a room routing code only, never a token, identity, hand or state. Keep database access restricted. A notification only schedules a bounded authoritative snapshot read; it cannot set a revision or publish a move. Regular reconciliation remains active even during listener failures, and the listener wakes all subscribed rooms after connecting. Notifications may be lost, so polling cannot be removed.

The pilot does not lower ordinary polling cadence and is not expected to reduce database cost yet. It adds a 250 ms minimum query interval for DB-triggered wakes; measure before relaxing fallback cadence. A persistent session can affect compute autosuspend and charges. Roll back by unsetting the direct URL and restarting the server, then optionally dropping the trigger/function. No production schema or settings were changed by this PR.

Full acceptance CI runs 1,000 loopback connections across five local hubs for five synthetic revisions, after fixed-port browser tests, in both polling and simulated server-side wakeup modes. The harness asserts complete delivery, not a production latency SLA. The wakeup mode does not measure actual PostgreSQL notification transit.

### Recorded baseline (2026-11-30)

CI run 46329173098, commit `cddebbdba9167117595d112d52f11c8d39a957ed`, Node 24.22.1: 1,000 loopback sockets, 200 rooms, 5 hubs, 5 rounds, 5,000/5,000 invalidations. Direct p50/p95/p99 1.99/3.35/3.54 ms; polling cross-hub 739.15/745.21/989.57 ms. Mock database, same process, no client state fetch; not evidence of production capacity. Full-core passed; subsequent homepage test could not bind fixed port 44292. Benchmark moved after browser tests to avoid potential ephemeral port reuse. Exact collision cause not proven. Isolated PostgreSQL transactional trigger acceptance passed in run 46329173151.
