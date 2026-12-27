# Social invitations and Facebook discovery

## Shipped behavior (no Meta account required)
- Private room Invite opens a native dialog with official mascot artwork, Facebook share composer, WhatsApp, native OS share and clipboard/manual fallback. Messenger is offered by the OS share sheet when installed; desktop users can paste the link in Messenger. Do not promise delivery or log composer openings as completed sends.
- `/challenge?room=...` is a noindex static, branded preview route. Its Open Graph artwork is built from the official deck. No fixed OG canonical URL is supplied so the unique room URL isn't deliberately collapsed to the homepage. Actual Meta crawler rendering must be checked after deployment. Room codes are intentional join capabilities; warn the sharer that third parties and anyone with the link may access the invitation. Existing room authorization, capacity, and guest play remain unchanged. No account tokens, session tokens or friend invite tokens are sent to social composers.
- Join CTA accepts only a validated room code and forwards the fixed player_share/referral/playtest attribution to the existing guest join page. The existing consented session funnel measures invite-entry joins and completed games. Native share/copy actions retain the existing invite_copied event; there is no tracking of private messages, recipients, or actual Facebook posts, and no new analytics cookies/pixels.

## Optional Facebook discovery (disabled pending review)
Facebook OAuth is used only to connect a signed-in existing PILEHEADS account, not to create a new account or replace Google sign-in. There is no email-based merge. `user_friends` can only return people using the same Meta app who granted the permission, and discovery additionally requires PILEHEADS opt-in. The server verifies the token's app ID, scope, validity and expiration, stores a keyed hash of the Facebook app-scoped ID, and retains no access token or imported contact list. Matches are bounded (one page, up to 100 input IDs and 20 displayed nicknames), filtered for blocked relationships, and temporarily available in a signed HttpOnly cookie. Existing single-use friend invite and mutual rivalry consent remain the only friendship creation flow. Disconnect removes the local identifier; account deletion cascades. No deprecated Player Finder or invitable_friends endpoints.

### Activation checklist (not performed)
1. Create/locate the Meta app; configure website Facebook Login, app domains and exact OAuth redirect `https://pileheads.com/api/account/facebook`.
2. Confirm current access level and request `user_friends` App Review/Advanced Access as applicable, provide test instructions and privacy/data deletion URLs. Verify Meta deauthorization and data deletion requirements in the app dashboard, including whether a signed callback is mandatory; do not activate until fulfilled. Privacy notice in this PR is a technical draft, not legal approval.
3. Apply `db/player-facebook-discovery-v1.sql` using the existing controlled database migration process, verify permissions and account-delete cascade. Do not grant the room role access. Review privacy and retention. Keep the feature off until checks pass.
4. Configure server-only Vercel secrets `PILEHEAD_FACEBOOK_APP_ID`, `PILEHEAD_FACEBOOK_APP_SECRET`, `PILEHEAD_FACEBOOK_DISCOVERY_SECRET` (stable independent random secret at least 32 characters), `PILEHEAD_FACEBOOK_GRAPH_VERSION` (approved supported version, e.g. v27.0), then `PILEHEAD_FACEBOOK_REVIEWED=1` and `PILEHEAD_FACEBOOK_DISCOVERY_ENABLED=1`. Existing production account registration/privacy gates must also be on. Never put secrets in NEXT_PUBLIC variables. Changing the discovery secret requires clearing old linkage hashes first.
5. Test using two opted-in Meta test users, consent denied, disconnect, blocked player, account deletion, expired code, signed session mismatch, and actual Facebook sharing debug preview. Verify Messenger availability on Android/iOS; native sharing target list is platform-controlled. No invitations have been sent.

## Meta references
- https://developers.facebook.com/docs/graph-api/reference/user/friends/
- https://developers.facebook.com/docs/graph-api/reference/debug_token/
- https://developers.facebook.com/docs/resp-plat-initiatives/app-review/introduction/
- https://developers.facebook.com/docs/sharing/reference/share-dialog/

The credential-free Facebook sharer link is a compatibility entry point, not the SDK Share Dialog API. Live composer availability requires device testing. To offer Facebook as a primary sign-in provider later, implement verified identity linking and recovery separately; this PR only provides voluntary discovery for existing players.
