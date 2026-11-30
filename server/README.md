# Server runtime

Server-only modules, consumed by the thin Vercel API handlers and the integrated Node service.

## Commerce and marketing

- [commerce-admin.cjs](commerce-admin.cjs)
- [commerce-core.cjs](commerce-core.cjs)
- [commerce-test-store.cjs](commerce-test-store.cjs)
- [commerce-test.cjs](commerce-test.cjs)
- [marketing-acquisition.cjs](marketing-acquisition.cjs)
- [marketing-admin.cjs](marketing-admin.cjs)
- [marketing-attribution.cjs](marketing-attribution.cjs)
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

The creative handoff CLI remains in scripts/. Public API routes and environment variables are unchanged. Remaining runtime modules in scripts/ will move in dependency-safe groups.
