# Production runtime settings (single environment)

Owner requested one environment, not staging and not a long list of environment variables. Production feature configuration lives in the existing Neon database. No new service, domain, deployment target or paid resource.

## Environment variables

Only these five application variables are needed for the account/pilot subsystem on Vercel Production:
- PILEHEAD_DATABASE_URL: existing multiplayer connection, do not overwrite.
- PILEHEAD_PLAYER_DATABASE_URL: distinct least-privilege player/account connection to that same database.
- PILEHEAD_GOOGLE_CLIENT_ID and PILEHEAD_GOOGLE_CLIENT_SECRET: existing Google OAuth client.
- PILEHEAD_ACCOUNT_FLOW_SECRET: independently generated random secret (at least 32 characters). HKDF-SHA256 with a domain-specific context derives the v1 room-seat key; do not rotate this master while any pilot seats need recovery. The existing OAuth flow uses this secret and seat keys never enter source or logs.

The canonical origin and privacy route are code constants. Old production operational env variables are ignored; non-production legacy configuration remains for existing tests/local workflows. Other unrelated existing application or hosting variables are unaffected. No new operational env flags. Both runtime connections must read the same singleton UUID and see matching feature settings/schema metadata before anything enables. The marker is not a substitute for confirming the configured endpoints if a database has been cloned. Failures disable new features, not private game logic. Each instance caches a result for 3 seconds, so toggling is near-real-time, not instantaneous; an already-started request can finish under its earlier snapshot. On cold cache, one small metadata query per connection. Benchmark real latency before broad release.

## Operator workflow

Apply db/product-runtime-settings.sql after the existing player and room schemas and group grants. The singleton row has every flag off. Both runtime roles can read settings, neither can write them; only player runtime can read hashed email invitations. Hashes are pseudonymous personal data, not anonymous. Maintain them using admin SQL, with the operator's authorization. Do not copy real invitations into CI or source control. The production accounts switch now permits open registration for any Google account with a verified email; it no longer reads or requires invitation hashes. The historical invite table is retained without modifying or deleting data. OAuth requests openid email, validates the signed identity and verified email, and stores the stable Google subject rather than raw email. Google Cloud must permit external public users (not only listed test users).

The privacy notice at /privacy must actually be published and reviewed, including controller/contact information, retention and deletion, before setting privacy_reviewed=true. This migration does not approve or publish a legal notice. Public account registration remains off until this review, both valid runtime credentials and Google OAuth configuration are in place. Example feature switches (operator-only, not automatically executed):
- SELECT privacy_reviewed,guest_profiles,accounts,round_history,private_history,progression,quick_play FROM pileheads_product_settings;
- UPDATE pileheads_product_settings SET accounts=true WHERE singleton=true; -- requires reviewed notice, working runtime and OAuth configuration
- UPDATE pileheads_product_settings SET quick_play=false WHERE singleton=true; -- independent kill switch
- UPDATE pileheads_product_settings SET accounts=false,private_history=false,progression=false,quick_play=false WHERE singleton=true; -- account pause with dependencies

Quick Play additionally requires pilot_accounts containing actual signed-in internal account UUIDs and the deadline/recovery and two-device release acceptance. Never put IDs or secrets in public logs. Legacy invitations do not govern public account sign-in. Quick Play still requires its separate explicit account allowlist; revoke sessions through authorized operator procedure when necessary. Settings are managed by the operator directly for now, not exposed to a public admin API. No account, XP or matchmaking activation is included in this refactor. The earlier preview and environment-based pilot runbooks describe historical implementation, not current production configuration.

## Production readiness diagnostics
The runtime loader emits a private Vercel log event named pileheads_runtime_readiness when its coarse reason changes in an instance. The event never includes connection strings, error messages, credentials, email hashes, internal IDs or query results. Reasons include missing URL, malformed connection string, DNS/network/HTTP transport/endpoint failures, database authentication/permission/schema category, mismatched database marker, missing OAuth configuration and ready. Supply a raw PostgreSQL URI without a shell command, quotes or surrounding whitespace; do not copy credentials into logs. The ready reason verifies the two configuration reads and presence/length of OAuth settings, not a successful Google exchange. Disabled features are expected even when ready. Trigger a read-only request to /api/player, then check project runtime logs. No new environment variable or public diagnostics endpoint is required. If Vercel's system environment exposure is off, deployment_environment_missing may appear; use the existing Vercel production settings rather than adding a feature flag.

Optional moderation: after approved migrations room-matchmaking-moderation.sql and room-matchmaking-safety-controls.sql, the singleton has a default-off moderation flag. It is effective only alongside an enabled restricted Quick Play pilot and matching schema readiness on both connections. Set moderation=true only after safety UX, report review, retention, privacy and real-device acceptance. No new production environment variables. Turning quick_play off also disables new moderation requests; honor outstanding unblock/access requests via the operator while disabled.

## Administration
After applying db/product-admin-access.sql, the operator maintains admin_email_hashes on the same singleton. Store only SHA-256 hashes of normalized exact Gmail addresses; no new environment variables, runtime writes, or admin accounts by default. Both runtime connections must agree and account sign-in must be enabled. Removing a hash revokes admin access after the existing short cache. See CONTROL-CENTER.md.
