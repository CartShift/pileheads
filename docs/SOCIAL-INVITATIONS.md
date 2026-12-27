# Social invitations

## Shipped behavior (no Meta account required)
- Private room Invite opens a native dialog with official mascot artwork, Facebook share composer, WhatsApp, native OS share and clipboard/manual fallback. Messenger is offered by the OS share sheet when installed; desktop users can paste the link in Messenger. Do not promise delivery or log composer openings as completed sends.
- `/challenge?room=...` is a noindex static, branded preview route. Its Open Graph artwork is built from the official deck. No fixed OG canonical URL is supplied so the unique room URL isn't deliberately collapsed to the homepage. Actual Meta crawler rendering must be checked after deployment. Room codes are intentional join capabilities; warn the sharer that third parties and anyone with the link may access the invitation. Existing room authorization, capacity, and guest play remain unchanged. No account tokens, session tokens or friend invite tokens are sent to social composers.
- Join CTA accepts only a validated room code and forwards the fixed player_share/referral/playtest attribution to the existing guest join page. The existing consented session funnel measures invite-entry joins and completed games. Native share/copy actions retain the existing invite_copied event; there is no tracking of private messages, recipients, or actual Facebook posts, and no new analytics cookies/pixels.

## Not included
Facebook friend discovery is separate, disabled work in #380. It needs Meta review, credentials and a database migration.

## Meta references
- https://developers.facebook.com/docs/sharing/reference/share-dialog/

The credential-free Facebook sharer link is a compatibility entry point, not the SDK Share Dialog API. Live composer availability requires device testing.
