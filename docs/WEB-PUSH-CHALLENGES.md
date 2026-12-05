# Web Push for friend challenges

Owner-approved direction, 2026-12-05. Reuse the existing account, friendship, extended rivalry and challenge flow. No new social graph, room creation flow, vendor or paid infrastructure. This branch is **receiver foundation only**; no permission prompts, sender or production activation.

## Product contract

- One Challenge action creates the existing authoritative challenge (30-minute expiry); the recipient can accept or dismiss it in the lobby as today.
- Optional browser push on challenge/rematch. Show contextual opt-in after first friend or in settings, never on arrival; no marketing notifications. Per-device enable/disable with clear denied, unsupported, and iOS Home Screen states. A missed/failed push never invalidates the in-game invitation.
- Keep lock-screen copy generic. On click, route to the existing signed-in rival view via /play#rival=<friendship UUID>, then resolve the current pending invitation from the authenticated account API. Never put a private room code, seat token, sender's name, email, or arbitrary URL in the push. Do not replace an active table. Expired/canceled/blocked challenges must not open a room.
- Stable per-rival tag avoids duplicate visible notifications. Existing challenge is the source of truth, not a second notification database.

## Remaining implementation and acceptance gates

1. Add a default-off DB runtime setting and schema readiness; create a separate subscription table with session/account ownership, endpoint hash uniqueness, account/session deletion cleanup, bounded device count and retention. Explicit opt-in and disable, no persistence in localStorage. Enforce same-origin POST, strict shape/size, endpoint allowlist with redirects disabled (SSRF), decoded P-256/auth key sizes, verified session, rate limits and least-privilege DB access.
2. Use a maintained Web Push implementation (web-push) with locked npm dependencies and VAPID keys held only in server secrets. Add authenticated status/register/unregister; handle rotation and expired subscriptions, logout/session revocation and shared browser account switching. No private keys in public export or logs.
3. Integrate delivery after the existing server-authorized rivalry challenge transaction. Resolve recipient solely from committed challenge + membership + current block state; bound TTL to challenge expiry and recheck before retry. Durable idempotent outbox or bounded best-effort delivery with explicit failure semantics; never report delivery as guaranteed. Delete 404/410 subscriptions, bound concurrency/timeouts, do not log endpoints or raw payloads. Avoid adding latency to game moves. Start with challenge/rematch only; friend-request and tournament types require separate product events.
4. Integrate contextual lobby/crew controls with existing PWA provider and authenticated account API. Only call Notification.requestPermission after an explicit click. Preserve incoming challenge visibility and accessible live announcement in foreground; avoid duplicate toast and push. Real-time invitation arrival or bounded foreground refresh needs verification.
5. Add regression tests for CSRF, cross-account access, forged recipients, blocked/removed friend, expiry/cancel, repeat challenge, device/session cleanup, unsupported browser and PWA offline/retirement variants. Exact-SHA CI, real PostgreSQL least-privilege tests, HTTPS real push on Android/desktop and installed iOS PWA, two-account join/expiry/reconnect, active match preservation. Do not activate before privacy notice, delivery and rollback are verified.

## Current increment

Shared push receiver script, appended only to enabled PWA builds (network-only and offline variants), with deterministic Node VM regression test. No new dependency. Generic typed payload and allowlisted same-origin navigation; no notification subscription or sender yet. Browser delivery is not verified.
