# Quick Play moderation: operator runbook
Status: proposed internal pilot process; **do not enable reporting until approved**. No public admin dashboard, automatic penalties, external reporting service, or new paid infrastructure.

## Before enabling
- Publish/review an accurate privacy notice covering reports and blocks, data access, purpose, retention, rights and account deletion. Review the proposed 30-day period and whether evidence preservation is necessary; obtain appropriate legal advice.
- Apply the moderation schema and safety-controls schema only through authorized migration; apply `db/room-moderation-operator-access.sql` after existing room roles. Verify review and maintenance roles in disposable acceptance before production. Create a dedicated read-only reviewer login securely; never grant it to runtime, never commit credentials.
- Assign an accountable human reviewer, a private contact channel for appeals and unblock/access requests, and a review schedule before opening the pilot. Keep moderation off if nobody can respond.

## Review
Read active aggregate counts by reason in the private SQL console using the reviewer role:
```sql
SELECT reason,count(*) AS reports
FROM public.pileheads_match_reports
WHERE expires_at>now()
GROUP BY reason ORDER BY reason;
```
For a specific triage batch, use bounded oldest-first review in the same private console:
```sql
SELECT offer_id,reporter_id,reported_id,reason,created_at,expires_at
FROM public.pileheads_match_reports
WHERE expires_at>now()
ORDER BY created_at,offer_id,reporter_id
LIMIT 50;
```
Use cursor-based pagination with the last (created_at,offer_id,reporter_id) tuple when needed. These are private pseudonymous identifiers; never copy them to public GitHub issues, analytics, screenshots or chat logs. A report is an allegation, not proof. Reports cannot be amended by the runtime, there is no automated ban, and a reviewer cannot change game results, accounts or blocks. Assess repeat reports in context, avoid retaliation or revealing reporter identity, and provide a private appeal route. Any action beyond a personal block requires separate documented operator authorization and appropriate evidence. No automated enforcement is implemented; do not claim a report has been resolved based solely on a successful submission. If no approved durable case system exists, do not collect free-text evidence or external logs.

## Retention and rights
- Proposed report lifetime: 30 days; account deletion of either participant cascades report removal. No account IDs or report contents return to other players. Confirm this deletion policy and backups/log handling before activation.
- Use the existing room maintenance login (not reviewer or runtime) for `node scripts/player-retention.cjs reports` and explicit `--apply`; aggregate counts only, 500 expired rows per batch, no automatic schedule. Verify counts after each run. Keep an approved cadence and review expired backlog.
- Blocking persists until explicitly removed or either account is deleted. During a disabled pilot, fulfill authorized access/unblock requests manually using existing privileged operator procedures; do not expose the opposing account ID. Do not retain data or deny access simply because the feature is paused.
- Record approved operator decisions privately and minimally, separate from this public repository; no external sharing or permanent enforcement ledger is added by this implementation.
