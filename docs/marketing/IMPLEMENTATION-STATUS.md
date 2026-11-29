# Implementation status — candidate

PR #262 contains the marketing workstream. Preserve one PR and batch coherent updates; avoid repetitive CI while retaining existing required checks. Source review is not production acceptance.

## Implemented candidate
- Existing admin-protected Growth API now supports same-origin marketing status and read-only deck-update audience preview.
- Preview disabled unless PILEHEAD_MARKETING_PREVIEW_ENABLED=1 and growth database/current notice configured. No new collection, no email addresses returned, no external sends.
- Growth page includes workflow status and link builder using existing attribution allowlists. No auto-fetch, no new recurring jobs.
- Pure planning policy fails closed; only deck-update dry-run may be previewed; launch and lifecycle delivery are not implemented.
- Optional aggregate-only preview-job SQL design; not applied, not called from runtime, no recipient data.
- Focused tests for policy and protected preview added to existing auto-discovered test suite.

## Open release gates
1. Confirm real privacy/processor/retention approvals and approved notice version.
2. Run exact-SHA CI, verify authenticated UI on real deployment; check existing growth behavior and no email sends.
3. Apply preview-job migration only after isolated PostgreSQL validation if needed; implement bounded worker/lease/recovery, atomic quotas and real integration tests.
4. Recipient lifecycle: confirmed deck consent is not lifecycle consent. Add suppression and withdrawal lifecycle before any delivery.
5. Provider: approved sender, marketing plan and verified signed webhooks; operator approval of immutable content, no blind retries, no production sends.
6. Referral creative, social approval/publishing, weekly reports and commerce remain open; do not describe them as live.
