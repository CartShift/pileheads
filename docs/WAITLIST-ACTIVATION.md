# Physical-deck waitlist: activation checklist

Scope: the double-opt-in email list for physical PILEHEADS deck updates,
rendered by `apps/web/components/deck-waitlist.tsx` on the homepage, `/shop`
and `/deck`, backed by `api/growth.js`. This document is the exact gate list
for turning it on. Nothing here authorizes a production change by itself:
each step needs explicit owner approval, and no migration, flag flip or
sender change may be bundled silently into an unrelated deploy.

Current behavior while disabled: every placement shows an honest
"Deck updates are not open yet" section with links to play online and
explore the cards. No form is rendered and no email address is collected.
That state is the correct public state until every gate below passes.

## How a signup works once enabled

1. The visitor enters an email address and ticks an unchecked consent box
   that names the purpose (physical-deck updates, launch news and
   availability), the confirmation step and unsubscribe. The form links the
   privacy notice and shows its notice version.
2. The browser posts `{action, email, consent, noticeVersion, source,
   contactWebsite}` to `/api/growth`. `source` is a fixed page category
   (`home`, `shop`, `deck`, or `unknown` for older cached pages).
   `contactWebsite` is a honeypot field hidden from people.
3. The server validates the exact payload shape, address format, consent
   and notice version, then applies the shared daily quota (50 accepted
   signup attempts per day across all visitors).
4. A filled honeypot receives the same generic `202 {ok:true}` as a real
   request, but nothing is stored, nothing is emailed and the quota is not
   consumed.
5. Otherwise a pending row is stored with hashed confirmation and
   unsubscribe tokens (24-hour confirmation expiry, at least 15 minutes
   between replacement requests) and Resend sends the confirmation email.
   The address counts as subscribed only after the visitor opens the link
   and explicitly confirms on `/deck-updates`.
6. The response is identical for a new address, a pending address, an
   already-confirmed address, a suppressed address and a confirmation-mail
   failure. The UI wording mirrors that: it never claims to know whether
   the address was already registered. Do not "improve" this into distinct
   success/already-registered states; that would turn the endpoint into an
   address-enumeration oracle.
7. Unsubscribe and confirmation links keep working after new signups are
   switched off, as long as the database URL remains configured. Never
   remove the database configuration while confirmed addresses are stored.

## Aggregate page-source counting (optional, consent-safe)

`db/growth-v6-waitlist-source.sql` adds `pileheads_waitlist_source_daily`
(day, fixed source category, request count). It has no email column and no
row-level events. When `PILEHEAD_WAITLIST_SOURCE_SCHEMA_READY=1`, the server
increments the daily counter for the page category before any address
lookup, so the count cannot reveal whether an address was new or known.
Honeypot hits and quota-rejected requests are not counted. Counting is
best-effort: a counting failure logs a generic warning and never blocks a
signup. The operator summary then includes
`waitlist.sourcesLast30Days`. Until the flag is set, the source field is
validated and discarded, so deploying the code before the migration is
safe. Suggested retention for the daily aggregates is at most 13 months
(cleanup statement is in the SQL file comments).

## Activation gates, in order

### 1. Legal and privacy

- [ ] Controller identity, contact route and Impressum are final and public.
- [ ] The privacy notice is approved for this exact processing (see the
      coordinator wording below) and published at a same-origin HTTPS URL.
- [ ] Lawful basis recorded: consent (GDPR Art. 6(1)(a)) via unchecked box
      plus double opt-in; withdrawal via unsubscribe in every email and the
      removal link, without affecting prior lawfulness.
- [ ] Retention decided and scheduled: pending rows expire after 24 hours
      and are deleted by the cleanup statement in `db/growth-v1.sql`;
      confirmed addresses need an agreed retention period and a deletion
      procedure for campaign closure, rights requests, bounces and
      complaints. Backup/log retention must match the notice.
- [ ] Processor terms in place for Neon (database) and Resend (email
      delivery), including region, sub-processors and any transfer
      safeguards the notice claims.
- [ ] A new notice version label is chosen for the approved text (1–40
      letters, digits, dot, underscore or hyphen, e.g. `deck-waitlist-2027-01`).
      Changing the notice text later means bumping this label; stale forms
      are then rejected with a reload message instead of silently recording
      consent to old wording.

### 2. Database (Neon)

- [ ] Apply `db/growth-v1.sql` to an isolated development database/branch
      first; verify tables, checks and the cleanup statements there.
- [ ] Apply `db/growth-v1.sql` to the production growth database only after
      the isolated run passes. It creates `pileheads_growth_reports`,
      `pileheads_growth_quota` and `pileheads_waitlist`. No migration runs
      automatically at deploy or runtime.
- [ ] Use a scoped database role for the growth service, separate from game
      rooms. Minimum grants: `SELECT, INSERT, UPDATE, DELETE` on
      `pileheads_waitlist`; `SELECT, INSERT, UPDATE` on
      `pileheads_growth_quota`; report-table grants only if reports are
      also enabled.
- [ ] Optional source counting: apply `db/growth-v6-waitlist-source.sql`
      the same way (isolated first), grant `SELECT, INSERT, UPDATE` on
      `pileheads_waitlist_source_daily`, and only then set
      `PILEHEAD_WAITLIST_SOURCE_SCHEMA_READY=1`.
- [ ] Schedule the reviewed retention cleanup (pending waitlist rows,
      quota rows, source aggregates) and verify deletion actually happens.
- [ ] Confirm database limits, backup and point-in-time-restore window are
      consistent with the privacy notice.

### 3. Email delivery (Resend)

- [ ] Resend account approved, with a verified sending domain or subdomain
      dedicated to PILEHEADS (SPF, DKIM and DMARC published and passing).
- [ ] `PILEHEAD_WAITLIST_FROM` is a real address on that verified domain
      whose mailbox is monitored or deliberately unmonitored with the
      notice saying so. It must differ from any future marketing sender.
- [ ] Open/click tracking disabled for confirmation mail; the confirmation
      email is transactional double-opt-in only, never a campaign.
- [ ] Sending limits and cost reviewed against the 50/day signup quota.
- [ ] Test delivery to owner-controlled inboxes at more than one provider;
      check spam placement, link fragments (`/deck-updates#confirm=...`),
      expiry and the unsubscribe path end to end on isolated data.

### 4. Environment variables (server-only, hosting provider)

Set in production only after gates 1–3. Never use a `NEXT_PUBLIC_` variable
for any of these, never commit values, and keep Preview disabled unless it
points at isolated test database and sender.

| Variable | Required value |
| --- | --- |
| `PILEHEAD_GROWTH_DATABASE_URL` | Scoped Neon connection string for the growth database |
| `PILEHEAD_GROWTH_PRIVACY_URL` | Approved same-origin HTTPS privacy URL, no query/fragment |
| `PILEHEAD_GROWTH_NOTICE_VERSION` | Approved notice version label (see gate 1) |
| `PILEHEAD_GROWTH_ORIGIN` | Optional; defaults to `https://pileheads.com`. Must match the privacy URL origin and the browser `Origin` header |
| `RESEND_API_KEY` | Resend API key for the verified sender |
| `PILEHEAD_WAITLIST_FROM` | Verified confirmation sender address |
| `PILEHEAD_CAPTURE_DISABLED` | Optional emergency stop: `1` closes both placements. Leave unset normally. |
| `PILEHEAD_WAITLIST_SOURCE_SCHEMA_READY` | `1` only after `db/growth-v6-waitlist-source.sql` is applied |
| `PILEHEAD_WAITLIST_CHANNEL_SCHEMA_READY` | `1` only after `db/growth-v7-waitlist-channel.sql` is applied; enables post-round placement |
| `PILEHEAD_GROWTH_OPERATOR_TOKEN` | Preview/operator summary only: random secret, at least 32 characters. Production summary uses account admin authorization instead |

Notes:

- The waitlist opens only when the database URL, privacy URL, notice
  version, `RESEND_API_KEY` and `PILEHEAD_WAITLIST_FROM` are present and valid,
  the deployment is production (`VERCEL_ENV=production`), and the emergency
  stop is not `1`. Preview and development do not collect addresses. Any
  missing piece keeps the disabled state rather than a half-working form.
- `PILEHEAD_GROWTH_ENABLED=1` (voluntary playtest reports) and the funnel
  flags are separate features with separate approvals; the waitlist does
  not need them.
- If marketing delivery is ever activated, `PILEHEAD_MARKETING_DELIVERY_SCHEMA_READY=1`
  additionally makes the signup endpoint honor the suppression list. That
  is a separate gate set; see `docs/marketing/IMPLEMENTATION-STATUS.md`.

### 5. Verification before announcing

Run against isolated data first, then once in production with an
owner-controlled address:

- [ ] `node tests/pilehead-waitlist-share.cjs` and
      `node tests/pilehead-growth.cjs` pass.
- [ ] Disabled state: with the flag off, homepage, `/shop` and `/deck` show
      "Deck updates are not open yet", no form, and no collection request.
- [ ] Enabled state: form shows purpose, unchecked consent, privacy link
      and notice version; invalid email and unticked consent produce
      inline errors with focus moved to the field; nothing is sent.
- [ ] New signup: one confirmation email arrives; the address is pending,
      not confirmed, until the link is opened and confirmation is clicked.
- [ ] Repeat signup with the same address before and after confirmation:
      identical response and UI wording, no duplicate confirmation email
      inside the 15-minute replacement window.
- [ ] Expired or tampered confirmation token: rejected without revealing
      whether the address exists.
- [ ] Unsubscribe removes the address, including after
      `PILEHEAD_CAPTURE_DISABLED=1` is set.
- [ ] Honeypot: a request with `contactWebsite` filled returns `202` and
      creates no row and no email.
- [ ] Quota: after 50 accepted attempts in a day the endpoint returns
      `429` and the UI says signups are paused; decide whether edge abuse
      protection is needed before wider promotion, because the shared
      quota can be exhausted by abuse.
- [ ] Source counting (if enabled): signups from each placement increment
      only their daily category; the operator summary shows aggregates and
      no addresses.
- [ ] Keyboard and screen-reader pass: labels, `aria-invalid`,
      `aria-describedby`, polite status announcements, assertive error
      summary, and focus moving to the "Check your inbox" heading.
- [ ] Rollback rehearsed: setting `PILEHEAD_CAPTURE_DISABLED=1`
      returns every placement to the honest disabled state
      while confirmation/unsubscribe links keep working.

## Coordinator integration notes

- Homepage: render `<DeckWaitlist source="home" />` (coordinator owns
  `apps/web/app/page.tsx`). `/deck` should render
  `<DeckWaitlist source="deck" />`. `/shop` already passes `source="shop"`.
  Omitting the prop is safe and counts as `unknown`.
- Browser test `tests/stack-next-browser.cjs` (`deckWaitlistScenario`)
  needs two expectation updates for the new behavior: the submit button is
  no longer disabled before consent (clicking it now shows inline
  validation instead, and still sends nothing), the posted payload gains
  `source:"shop"` and `contactWebsite:""`, and the disabled reload now
  shows the "Deck updates are not open yet" section instead of no section.
- Social proof (`apps/web/components/social-proof.tsx`) is data-driven and
  currently renders the honest no-reviews playtest invitation because
  `VERIFIED_SOCIAL_PROOF` is empty. Add an entry only with a real quote,
  attribution, source and verification date plus permission to publish.

## Exact privacy-notice wording for the coordinator

`apps/web/app/privacy/page.tsx` is owned by the coordinator; this slice did
not edit it. When the waitlist is activated, replace the current generic
deck-update sentence with wording equivalent to the following, filling the
bracketed facts only with verified values, and bump
`PILEHEAD_GROWTH_NOTICE_VERSION` to match:

> **Physical deck update emails (only if the list is open).** If you enter
> your email address in the deck-update form and tick the consent box, we
> process your email address, the notice version you agreed to, and the
> times of your request and confirmation solely to send you updates about
> the physical PILEHEADS deck, including launch news and availability. The
> legal basis is your consent (Article 6(1)(a) GDPR). Your subscription
> becomes active only after you confirm through the link we email you
> (double opt-in); unconfirmed requests expire after 24 hours and are then
> deleted. We use [Resend, processor details and region] to deliver these
> emails and [Neon, region] to store the list. We also keep an aggregate
> daily count of signup requests per page (homepage, shop or deck page);
> this count is not linked to your email address. You can withdraw consent
> at any time through the unsubscribe link in every email or by contacting
> us; withdrawal stops future deck-update emails and removes your address
> from the list. We keep confirmed addresses until [agreed retention
> period or event], after which they are deleted. Joining the list is not
> a preorder and creates no payment or delivery obligation.

If aggregate source counting is not activated, delete the sentence about
the daily count instead of publishing it. If the list is not open, keep a
shorter truthful sentence stating that no email addresses are currently
collected for deck updates.

## Post-first-round placement

The round-end prompt (`source=post_round_first`) reuses this exact
double-opt-in mechanism; there is no parallel collection path. It is
available only while the waitlist is enabled and both source/channel
schema readiness flags are set. Without those migration flags the prompt
renders nothing and the API rejects that source. The shared emergency stop
closes every placement. Owner approval is still required before deploying
production configuration that meets these conditions.

Requests also carry an aggregate arrival `channel` from a closed list
(`instagram`, `facebook`, `reddit`, `tiktok`, `youtube`, `itch`, `direct`,
`referral_room`, `other`), derived from UTM or referrer domain in the
browser. No full URL or free-form value is accepted. Channel counting
needs `db/growth-v7-waitlist-channel.sql` applied first and then
`PILEHEAD_WAITLIST_CHANNEL_SCHEMA_READY=1` (with the v6 source flag);
until then the channel is validated and discarded and post-round
requests are not counted. GA4 funnel events use closed categories only
and fire only after analytics consent.
