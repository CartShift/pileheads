# Implementation status — PR #262

Candidate code, not production acceptance. One PR and branch; batch changes; preserve required CI.

## Implemented candidate
- Existing admin-protected Growth API supports same-origin workflow status, aggregate audience preview, immutable campaign drafts, approval, archive, and a bounded dry-run worker.
- Workspace and schema flags default OFF. Preview uses existing confirmed deck-purpose consent with current notice; never selects addresses or sends.
- Campaign studio supports planned dates, fixed UTM categories, manual copy of approved social posts, and a queued aggregate deck audience preview. No automatic external publishing.
- Explicit SQL migration stores campaign revisions and aggregate preview jobs. One atomic SQL statement selects up to five due approved campaigns with row locks and computes aggregate count; old notice cancels. Failed statements roll back, no lease or blind retry necessary for this non-network task.
- Existing result-card generator, Web Share and anonymous consented session funnel reused. No new person tracking, referral IDs, or account linking.
- Regression tests cover policy, admin preview and operations. Live PostgreSQL and browser acceptance remain required.
- Existing Growth dashboard reports observed funnel metrics. No D1/D7 or causal inference from anonymous temporary sessions.

## Setup and gates
1. Apply db/marketing-preview-v1.sql to isolated growth database with scoped permissions only. Confirm approved retention and real privacy notice; no production DDL authorized.
2. After verified migration, set server-only PILEHEAD_MARKETING_SCHEMA_READY=1 and PILEHEAD_MARKETING_WORKSPACE_ENABLED=1; existing PILEHEAD_GROWTH_DATABASE_URL and operator gate required. PILEHEAD_MARKETING_PREVIEW_ENABLED=1 separately enables count previews. No cron configured.
3. On /growth, load automation status; create fictional draft, approve, queue, run due preview, archive. Test exact-origin and non-admin rejection, no recipient data, no messages.
4. Production recipient delivery, separate lifecycle opt-in, suppression/withdrawal propagation, signed provider webhooks, atomic send quotas and idempotent reconciliation remain unimplemented; do not activate marketing sends.
5. Buffer provider integration and scheduled publication remain unimplemented; use approved copy handoff manually. Commerce automation remains blocked on commercial readiness. No automatic spending or publication.
6. Verify real-device UI, database concurrency, CI and privacy before promotion. Rollback flags disable new workspace actions and preview; no effect on existing waitlist removal.
