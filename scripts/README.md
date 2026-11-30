# Scripts map

This directory contains both runtime modules and development tools. The groups below describe primary responsibility, not separate deployables. Do not relocate runtime modules without tracing API and server imports.

## Runtime / API modules

- [account-api.cjs](account-api.cjs)
- [account-store.cjs](account-store.cjs)
- [admin-auth.cjs](admin-auth.cjs)
- [analytics-policy.cjs](analytics-policy.cjs)
- [commerce-admin.cjs](commerce-admin.cjs)
- [commerce-core.cjs](commerce-core.cjs)
- [commerce-test-store.cjs](commerce-test-store.cjs)
- [commerce-test.cjs](commerce-test.cjs)
- [funnel-core.cjs](funnel-core.cjs)
- [funnel-server.cjs](funnel-server.cjs)
- [google-oidc.cjs](google-oidc.cjs)
- [growth-core.cjs](growth-core.cjs)
- [marketing-acquisition.cjs](marketing-acquisition.cjs)
- [marketing-admin.cjs](marketing-admin.cjs)
- [marketing-attribution.cjs](marketing-attribution.cjs)
- [marketing-creative-handoff.cjs](marketing-creative-handoff.cjs)
- [marketing-dispatch.cjs](marketing-dispatch.cjs)
- [marketing-http.cjs](marketing-http.cjs)
- [marketing-operations.cjs](marketing-operations.cjs)
- [marketing-planning.cjs](marketing-planning.cjs)
- [marketing-policy.cjs](marketing-policy.cjs)
- [marketing-provider.cjs](marketing-provider.cjs)
- [marketing-report.cjs](marketing-report.cjs)
- [marketing-unsubscribe-handler.cjs](marketing-unsubscribe-handler.cjs)
- [marketing-webhook-handler.cjs](marketing-webhook-handler.cjs)
- [marketing-webhook.cjs](marketing-webhook.cjs)
- [marketing-worker-handler.cjs](marketing-worker-handler.cjs)
- [matchmaking-api.cjs](matchmaking-api.cjs)
- [matchmaking-assignment.cjs](matchmaking-assignment.cjs)
- [matchmaking-moderation.cjs](matchmaking-moderation.cjs)
- [matchmaking-queue.cjs](matchmaking-queue.cjs)
- [matchmaking-settlement.cjs](matchmaking-settlement.cjs)
- [online-game.cjs](online-game.cjs)
- [player-friends.cjs](player-friends.cjs)
- [player-progression.cjs](player-progression.cjs)
- [player-retention.cjs](player-retention.cjs)
- [private-history.cjs](private-history.cjs)
- [public-room-deadlines.cjs](public-room-deadlines.cjs)
- [realtime-hub.cjs](realtime-hub.cjs)
- [realtime-poll-policy.cjs](realtime-poll-policy.cjs)
- [render-server.cjs](render-server.cjs)
- [room-lifecycle.cjs](room-lifecycle.cjs)
- [room-retention.cjs](room-retention.cjs)
- [room-standings.cjs](room-standings.cjs)
- [round-receipts.cjs](round-receipts.cjs)
- [runtime-config.cjs](runtime-config.cjs)

## Build and CI

- [build-integrated.mjs](build-integrated.mjs)
- [build-pwa-offline.mjs](build-pwa-offline.mjs)
- [build-vercel.mjs](build-vercel.mjs)
- [publish-next.mjs](publish-next.mjs)
- [pwa-build-config.mjs](pwa-build-config.mjs)
- [pwa-offline-worker.js](pwa-offline-worker.js)
- [sync-game-engine.cjs](sync-game-engine.cjs)
- [verify-engine-parity.cjs](verify-engine-parity.cjs)

## Testing, benchmarks and operations

- [aggregate-playtest-reports.cjs](aggregate-playtest-reports.cjs)
- [audit-stack-homepage.cjs](audit-stack-homepage.cjs)
- [bench-endgame-attrition.cjs](bench-endgame-attrition.cjs)
- [bench-endgame-lab.cjs](bench-endgame-lab.cjs)
- [bench-simulator.cjs](bench-simulator.cjs)
- [check-render-production.mjs](check-render-production.mjs)
- [check-seo-production.cjs](check-seo-production.cjs)
- [playtest-report-aggregate.cjs](playtest-report-aggregate.cjs)
- [seo-audit.cjs](seo-audit.cjs)
- [simulate.mjs](simulate.mjs)
- [smoke-live.cjs](smoke-live.cjs)
- [test-stack-design-system-browser.cjs](test-stack-design-system-browser.cjs)

## Creative and asset tooling

- [capture-stack-marketing.cjs](capture-stack-marketing.cjs)
- [creative-studio-core.cjs](creative-studio-core.cjs)
- [creative-studio.cjs](creative-studio.cjs)
- [creative-video-core.cjs](creative-video-core.cjs)
- [creative-video.cjs](creative-video.cjs)
- [import-production-rc1-art.py](import-production-rc1-art.py)
- [import-production-rc3-art.py](import-production-rc3-art.py)

## Repository maintenance and other tools

- [ci.mjs](ci.mjs)
- [test.mjs](test.mjs)
- [repository-audit.mjs](repository-audit.mjs)
