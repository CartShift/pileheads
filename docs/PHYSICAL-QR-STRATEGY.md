# Physical QR growth strategy
## Permanent print destinations
- Packaging side: https://pileheads.com/try — Play free now.
- Community insert: https://pileheads.com/join — Join the PILEHEADS community.
- Retail display: https://pileheads.com/qr/retail — Try before you buy.
- Creator kit: https://pileheads.com/qr/creator — Challenge your friends.
- Inside-box owner card: https://pileheads.com/redeem — Enter the separate private code manually. Never encode a live secret in a public QR URL.
- Instruction booklet stays self-contained, no QR requirement.
Use standard QR Model 2, high-contrast dark modules on light background, four-module quiet zone, no logo overlay. Prototype at 25–30 mm minimum and verify actual print on multiple phones before approval. Include the readable URL. QR is not a retail EAN/GTIN.
## Implementation
Static Next pages reuse brand assets, explicit play links work before hydration, no sign-in wall to play. GA4 public QR pageviews use fixed source categories (packaging_qr, community_card, retail_partner, creator_qr), medium qr, campaign physical_launch; never raw query data. Existing consent gate remains unchanged. First-party consented game funnel deliberately maps QR sources to existing community/creator categories pending a reviewed taxonomy migration; QR-specific funnel joins, shop conversion and per-partner campaign IDs are NOT implemented. Do not equate pageviews with unique scans, people or sales. No individual tracking, cross-device tracking or new infrastructure.
## Owner code lifecycle
The separate owner page calls existing same-origin account API. 128 random bits, SHA-256 digest at rest, parameterized atomic claim to the current verified account, idempotent retry for same owner, expired sessions rejected; consumed codes stay consumed after account deletion. Revoked codes are excluded. This registers physical ownership only, not a paid entitlement or Premium promise. Authentication uses the existing profile; no secret in query strings or browser persistence.
Owner migration is explicit, off by default. Test on an isolated database: apply db/owner-redemption-v1.sql after account/settings schemas; grant scoped player role as described; verify same-code concurrent claims, deletion, revocation, unauthorized attempts and provider failure. Configure readiness via existing runtime settings; set owner_redemption=true only after tests, manufacturing and privacy/retention approval. Preview uses explicit OWNER_REDEMPTION flags following the existing runtime pattern. No production migration or issuance in this PR.
Generate a dry-run batch with node scripts/generate-owner-batch.cjs PROTOTYPE 5 /absolute/private/new-directory. Only the private CSV reaches the approved printer securely; import the JSON hashes using parameterized operator SQL in a transaction. Never commit or log either file; verify uniqueness, spoilage handling, batch counts and revoke destroyed inventory. Production batch import and operator UI not yet automated. Choose entitlement/reward economics and refund/replacement policy before retail printing. Do not distribute real codes yet.
## Remaining gates
- Verify live URLs, responsive pages, QR scan acceptance, opt-in and rejected analytics, and real isolated PostgreSQL concurrency.
- Add channel-specific funnel attribution, partner/creator campaign registry, conversion events and admin reporting with no raw identifiers in analytics; commerce remains gated.
- Approve benefit economics (badge or Premium duration), payment integration, customer support/replacement and physical print files. No real Premium or checkout in this PR.
