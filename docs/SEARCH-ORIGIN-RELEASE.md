# Search-origin measurement release candidate

No new service or automatic DDL. Existing production growth status was disabled on Dec 1. This change adds a separate positive boolean cohort in the existing explicit opt-in session funnel, with a second disabled-by-default feature gate. It is **likely search origin**, not proven organic search or a unique person. Recognized exact HTTPS search hosts only, known ad/campaign/invite markers take precedence; no raw referrer, search query, engine name, or account ID is persisted or sent. The initial classification is memory-only until explicit funnel consent. It can be lost on a full reload or if referral data is absent. Unmarked paid search may be misclassified. Never join these observations with GSC/GA identifiers.

## Operator gates (not performed)
1. Review approved privacy language, consent scope and revised notice version; retain existing opt-in and withdrawal.
2. On isolated DB verify existing growth v2 and QR schema; apply db/growth-v5-search-origin.sql explicitly; verify old and new inserts, deletion, expiry and retention. No new identity or table.
3. Set PILEHEAD_ORGANIC_FUNNEL_SCHEMA_READY=1 only after verified migration. PILEHEAD_ORGANIC_FUNNEL_ENABLED=1 only after owner approval, revised notice and existing funnel gates; requires PILEHEAD_FUNNEL_ENABLED=1. Do not enable either automatically.
4. Real browser test search landing -> play -> affirmative session consent -> start and complete -> operator-only dashboard -> withdrawal. Verify no pre-consent POST, no raw values, no campaign/invite misclassification, rejected storage, kill switch and exact-schema fallback. GSC and GA4 remain independent.
5. Turn feature flag off to prevent new organic cohort registrations; existing session deletion still works. Keep schema-ready true for historical aggregate until retention cleanup. Revert app changes if needed; do not drop the column while deployed code reads it.

## Performance
Disable speculative play CTA/shared navigation prefetch as a reversible experiment. Preserve direct links and campaign anchors. Compare exact candidates using the existing synthetic harness, including LCP element/largest resources, mobile transfers and click-to-play behavior. Record no improvement unless measured. See SEO-OPERATIONS.md for baseline.
