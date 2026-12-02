# Engineering excellence and production hardening

Baseline: main c4c90da, reviewed 2026-12-02. Preserve the 58-card official rules, one shared engine, server authority, existing Vercel/Neon and fallback Render. No paid tooling, infrastructure migration, or user-facing feature changes.

## P0: release safeguards
- [x] Add dependency-free runtime validation for core room/reaction wire shapes; reject malformed or opponent-private fields, and reconcile unknown-result moves without replaying them.
- [x] Separate reaction acknowledgements from room snapshots; validate socket reactions.
- [x] Add a candidate strict Content Security Policy in report-only mode; existing enforced policy remains unchanged. This intentionally reports Next inline scripts. No external collector or new data processing. Inspect DevTools on the deployed pages, enumerate required hashes/origins (including consented analytics and PWA), then tighten and enforce only after verification.
- [ ] **Owner action:** [configure the active default-branch ruleset](https://github.com/CartShift/pileheads/rules/28317052). The required checks list was empty at baseline. Require exact fast, full, secret and both dependency audit job names in docs/CI.md. Do not waive failed/skipped code acceptance. Connector cannot edit this setting.
- [ ] Audit every privileged route, runtime command schema, account and commerce response; keep existing authorization and revision CAS.
- [ ] Verify production DB backup/restore, roles, secret separation and rollback readiness.

## P1: maintainability
- [x] Extract lobby navigation and best-effort preference storage from GameTable.
- [x] Add runtime syntax checks to both CI tiers; keep strict frontend typecheck and existing deterministic suites.
- [x] Correct primary/fallback hosting documentation.
- [ ] Extract socket/polling lifecycle, local gameplay controller, online reconciliation and card interaction in tested behavior-preserving slices. Do not move game authority into presentation hooks.
- [ ] Select and lock a lint/format toolchain, establish a baseline, enforce on changed files first; no repository-wide formatting churn.
- [ ] Move production services out of scripts/ and replace legacy dist source naming with explicit source/output boundaries; preserve public paths and deployment compatibility.
- [ ] Gradually strengthen backend types and shared contracts instead of rewriting JavaScript in one batch.

## P2: performance, accessibility and observability
- [ ] Capture actual current launch-performance artifacts and set reviewed budgets for transfer bytes, JS, layout stability, selection response and real multiplayer latency. Avoid guessing a failing budget from no baseline; synthetic lab timings are not field CWV.
- [ ] Verify two real devices, reconnect, out-of-order invalidations, interrupted mutations and current 58-card matches; add cross-browser and keyboard/reduced-motion coverage where missing.
- [ ] Establish privacy-preserving error counts, API latency, room conflict/reconnect and WebSocket recovery metrics; no tokens, hands, or raw request bodies in logs. Prefer existing infrastructure; no paid services without approval.

## P3: developer experience
- [ ] Evaluate one locked workspace install, source boundaries, naming and dead asset removal against actual deployment and rollback requirements.
- [ ] Keep CI provider-neutral, no duplicate automatic providers, consolidated full acceptance before merge; smoke primary production on intended release.

## Acceptance
Every code batch needs relevant regression tests, strict typecheck and the existing consolidated CI suite. Record actual results and blockers, not inferred green status. No load or intrusive security testing against production. A report-only CSP is not enforcement; the wire guard is not a replacement for full command authorization or engine invariants.
