# PILEHEADS Marketing Automation — implementation ledger

Status: foundation candidate; external delivery disabled. Baseline: main 4ab7799b0f3220143b85462db606ac2323322bb2 (2026-11-29). Owner: product/engineering. This public document contains technical design only, no real contacts, credentials or confidential budgets.

## Objective and constraints

Acquire players, complete first games, encourage repeat play and voluntary referrals, and eventually convert confirmed physical-deck interest. Reuse the static Next export, same-origin Node API, scoped Neon growth database, existing admin access and GA4. No new paid service, persistent worker, identity graph, or changes to game rules. Respect the public-launch and commerce gates (#172), existing SEO and privacy-first measurement (#138). No external sends or paid plans authorized by implementation alone.

## Verified baseline

- api/growth.js: voluntary report, consent-gated funnel, confirmed deck waitlist, Resend confirmation delivery and token removal. Production summary calls account admin authorization. Preview uses operator token. Do not copy the auth mechanism or publish contact details.
- db/growth-v1.sql and db/growth-v2-funnel.sql: existing scoped schemas, explicit operator migrations; temporary opted-in sessions, not unique people.
- scripts/growth-core.cjs and apps/web/lib/growth-attribution.cjs: fixed attribution and report validation; do not broaden to arbitrary URLs or personal IDs.
- apps/web/app/growth: existing aggregate admin dashboard.
- vercel.json: static output plus functions; no cron configuration observed at baseline.
- Existing docs/GROWTH-INFRASTRUCTURE.md, GROWTH-SESSION-FUNNEL.md, GOOGLE-ANALYTICS.md and SEO-IMPLEMENTATION-PLAN.md retain their acceptance gates.
- Deployment flags, live database migration state, real consent notice, verified sender, provider plans, Buffer connection and actual traffic are not established by this source audit.

## Ordered backlog

| ID | Priority | Deliverable | Acceptance / dependencies |
| --- | --- | --- | --- |
| MA-00 | P0 | Baseline, event/workflow registry and conservative policy | Reuse existing data and distinguish proposed from observed events; pure tests; no sends |
| MA-01 | P0 | Consent and recipient lifecycle | Deck-only confirmed waitlist reused; separate explicit optional lifecycle consent if approved; withdrawal and deletion propagate; no account or GA4 identity joins by default |
| MA-02 | P0 | Bounded database queue | Explicit isolated migration, scoped DB role, unique logical job key, indexed due rows, atomic claim/lease, retry and dead-letter, retention and deletion; no job enqueue from untrusted client or game move critical path |
| MA-03 | P0 | Worker and operator controls | Authenticated bounded batch, default off and dry-run, recheck current consent/suppression, atomic quota, idempotency key, safe unknown-outcome reconciliation, no unbounded scans; verify hosting plan and scheduler before configuring |
| MA-04 | P0 | Email adapter | Reuse confirmation path; verified sender and scoped credentials; marketing separate from transactional; signed webhook/replay protection; unsubscribe, bounce/complaint suppression; test recipients only; provider marketing terms and plan verified |
| MA-05 | P0 | Activation and referral | First game tips/rematch/share using existing game UI; voluntary invite links preserve compatibility; safe share previews; no secret room/session IDs in analytics; no referral rewards or identity tracking without separate review |
| MA-06 | P1 | Lifecycle messaging | Welcome, milestone and win-back only after separate lawful consent and reliable account-level events; no D1/D7 or dormant-player inference from 24h funnel sessions |
| MA-07 | P1 | Growth admin | Expand existing page: aggregate segment counts, workflow status, dry-run, approvals, jobs and sanitized logs; server-side authorization on every action; no personal data in public assets |
| MA-08 | P1 | Social and creative | Content calendar, approved copy/assets, fixed allowlisted UTMs, Buffer adapter after channel/API entitlement check; manual export fallback; no auto-publication before approval |
| MA-09 | P1 | Weekly intelligence | Counts, denominators, missingness and cohorts documented; report on available metrics only; no fabricated retention or AI inference from tiny samples |
| MA-10 | P2 | Commerce and physical-to-digital | Real paid-order events, shipping, consent-gated feedback, redemption and retail attribution only after #172 and actual product readiness; no fake sale availability |
| MA-11 | P0 | Acceptance and rollout | Exact-SHA tests, isolated database/provider acceptance, manual mobile UX, privacy/retention and operator approval; gradual rollout, rollback and budget limits |

MA-00 → MA-01 → MA-02 → MA-03 → MA-04; MA-05 can proceed independently using existing local UI. MA-06 requires lawful recipient lifecycle and reliable account events. MA-07 starts read-only; MA-08/09 can use approved aggregate exports. MA-10 is separately gated. Avoid simultaneous edits to shared game/SEO layouts.

## Initial workflow contracts

- first-game activation: local UX only; no mail, no identity linkage.
- first-completion/rematch: local UX only, best-effort observation.
- friend invitation: user-initiated share, not automatic message delivery.
- deck product update and launch: existing verified deck-update consent only; operator-approved campaign; no launch mail until true commercial availability.
- welcome and win-back: deferred pending separate consent and identity/retention review. Candidate timing: welcome after verified consent, inactive after 7 days, at most one follow-up after 30 days; cancel if returned. No schedule enabled.
- weekly digest: aggregate operator report, no contact-level data.
- proposed social publication: operator-approved content only.
- commerce: disabled until legal, provider and fulfillment gates.

## Measurement

Initial north star: weekly players completing games is a future account-level metric, not measurable with current anonymous session data. Use weekly opted-in sessions with observed first completion as the current proxy, explicitly labeled. Report completion / started sessions, rematch starts / completed sessions, invite copies, join among invite-entry sessions and confirmed waitlist counts. No causal inference or unique-person conversion from the existing funnel. GA4 separate, aggregate and consent-gated. Set baselines before targets or paid acquisition.

## Operational safeguards

Default disabled, explicit per-workflow approval, preview/test recipient allowlist, dry run without external side effects, global and per-contact caps, recheck at delivery, unsubscribe remains functional when collection/sends are disabled. Keep tokens hashed, secrets server-side, logs sanitized; suppress bounced/complaint addresses using an approved minimal retention design. No tracking pixels by default. Separate purpose-specific consent, analytics and transactional messages; no cold automated outreach. Legal/processor/notice/retention approval remains an operator gate, not inferred from code. Handle provider timeouts as unknown delivery rather than blindly resending. Do not run cron, apply production SQL, provision paid features or send messages until verified and approved.

## Testing and rollout

Pure policy tests in the existing auto-discovered test suite; then real PostgreSQL concurrency/lease/dedup/rollback tests, mocked provider and signed webhook tests, admin authorization and CSRF tests, consent withdrawal before delivery and after enqueue, quota races, kill switch, suppression, retention and deletion, failure isolation and game latency regression. Run focused checks during slices and consolidated CI at integration. Do not equate source/CI success with live acceptance. Keep preview isolated; deploy disabled; operator test one approved mailbox; verify removal; gradually enable each reviewed workflow. Rollback disables scheduling/delivery while preserving removal and data rights.

## Status

MA-00 candidate complete. MA-02/03/04/07 candidate: campaign workspace, preview and delivery queues, bounded worker, consent/suppression recheck, Resend adapter, unsubscribe and signed webhook, gated admin controls. MA-05 existing voluntary result cards and share flow reused, fixed-category campaign builder added; person-level referral attribution deferred. MA-08 approved social export and draft-only Buffer adapter. MA-09 weekly aggregate report added. MA-01/06/10 remain open for separate lifecycle consent/account linkage, provider reconciliation acceptance and commerce. See IMPLEMENTATION-STATUS.md for exact configuration, limitations and operator gates. No production migration, scheduler activation, external account changes or campaign activation. Keep all work in PR #262 and consolidate CI without disabling required checks.

## Follow-up candidate
MA-05/08/09 extended with fixed invitation referral categories, acquisition aggregates, reviewed Creative Studio copy handoff, organization partnership pipeline and observational source-comparison plans. No individual referral IDs, randomized assignment, contact-level CRM or live publication. See IMPLEMENTATION-STATUS.md for schema/rollout gates.
