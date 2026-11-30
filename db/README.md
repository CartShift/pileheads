# Database SQL

This directory contains schema definitions, incremental SQL changes, role/access configuration, and verification queries for the PostgreSQL backend. File names are historical identifiers used by deployment runbooks and tests; they are not a universal chronological migration order.

Use isolated development/test databases. Never commit credentials or run unreviewed schema changes against production. Review the [architecture](../docs/ARCHITECTURE.md), [hosting runbook](../docs/vercel-hosting.md), [security operations](../docs/SECURITY-OPERATIONS.md), and relevant feature-specific documentation before applying changes.

## Inventory

- [commerce-test-operations-v1.sql](commerce-test-operations-v1.sql)
- [commerce-test-v1.sql](commerce-test-v1.sql)
- [commerce-v1.sql](commerce-v1.sql)
- [growth-v1.sql](growth-v1.sql)
- [growth-v2-funnel.sql](growth-v2-funnel.sql)
- [growth-v3-aggregate.sql](growth-v3-aggregate.sql)
- [marketing-delivery-v1.sql](marketing-delivery-v1.sql)
- [marketing-planning-v1.sql](marketing-planning-v1.sql)
- [marketing-preview-v1.sql](marketing-preview-v1.sql)
- [player-accounts-v1.sql](player-accounts-v1.sql)
- [player-friends-v1.sql](player-friends-v1.sql)
- [player-profiles-v1.sql](player-profiles-v1.sql)
- [player-retention-access.sql](player-retention-access.sql)
- [preview-runtime-access.sql](preview-runtime-access.sql)
- [product-admin-access.sql](product-admin-access.sql)
- [product-runtime-settings.sql](product-runtime-settings.sql)
- [product-public-matchmaking.sql](product-public-matchmaking.sql)
- [room-access-roles.sql](room-access-roles.sql)
- [room-matchmaking-assignment.sql](room-matchmaking-assignment.sql)
- [room-matchmaking-moderation.sql](room-matchmaking-moderation.sql)
- [room-matchmaking-queue.sql](room-matchmaking-queue.sql)
- [room-matchmaking-safety-controls.sql](room-matchmaking-safety-controls.sql)
- [room-moderation-operator-access.sql](room-moderation-operator-access.sql)
- [room-player-progression.sql](room-player-progression.sql)
- [room-private-history.sql](room-private-history.sql)
- [room-receipt-retention-access.sql](room-receipt-retention-access.sql)
- [room-retention-index.sql](room-retention-index.sql)
- [room-round-receipts.sql](room-round-receipts.sql)
- [room-schema-development.sql](room-schema-development.sql)
- [verify-preview-runtime-access.sql](verify-preview-runtime-access.sql)
