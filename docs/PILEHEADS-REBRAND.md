# PILEHEADS naming and compatibility policy

PILEHEADS is the sole current product and brand name. Use it in customer-facing copy, current documentation, CI workflow and job display names, release reports, support materials and new development. The canonical repository is `CartShift/pileheads` and the active production origin is https://pileheads.com on Vercel. Do not deploy to Render as part of routine development.

The approved artwork and brand kit originate from the [review library](https://drive.google.com/drive/folders/1UFx-WZxWTABDM7_MBJhSOZM4UDtek96K). The official edition has 58 cards including 5 DOWN; old review materials are not manufacturing approvals.

## Compatibility boundaries

| Area | Policy |
| --- | --- |
| Product copy, workflow and job display names | Use PILEHEADS. |
| Historical routes (`/stack`, `/pilehead/`), room API and invite links | Preserve working redirects and contracts. |
| Browser storage, cookies, account/room tokens and rule versions | Never rename or reset without an explicit backward-compatible migration and regression tests. |
| Environment variables, database schemas and analytics events | Preserve integration contracts; new canonical names require dual-read or compatible aliases, consumer inventory and verified migration. |
| CSS classes, asset filenames, test entry points, cache keys and artifact identifiers | Machine identifiers are not product names. Rename only with all consumers updated and compatibility verified. |
| Historical documents, commits and release evidence | Preserve facts and original identifiers; label superseded guidance and link the current authority. |

## Acceptance and migration

The first cleanup changes visible CI names, current operational documentation and legacy deployment automation. Workflow paths, job IDs, runner configuration, checks, triggers for active CI, cache keys and artifact names remain stable. The old Render workflow is manual-only, disabled by default at dispatch, and requires explicit owner authorization. No service or database is deleted.

Inspect branch rules and any external check-name consumers before merging. Validate the exact candidate SHA using the renamed fast and full acceptance workflows and applicable security checks. Verify Vercel deployment after merge. Do not claim real-device or live gameplay acceptance from automated checks.

For subsequent identifier migration, inventory consumers, add aliases or migrations before changing persisted values, verify old sessions, invite routes, APIs and production assets, and remove aliases only after evidence supports retirement. Never perform a repository-wide blind string replacement.
