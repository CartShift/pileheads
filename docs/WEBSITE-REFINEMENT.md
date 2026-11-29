# PILEHEADS website refinement — 2026-11-29

Preserve the accepted Pile City stage, artwork, layout and scene motion. The rejected editorial overhaul is not a reference. This first pass consolidates masthead styling into product-shell.css and introduces shared printed-panel tokens for restrained framing, depth and body copy. Homepage chapter rhythm, lobby tickets, public guides, profile and shop are refined without altering routes, analytics, gameplay, auth, card geometry or motion controllers. The homepage retains its existing three links and dedicated Play CTA; the profile link no longer impersonates the primary play action.

## Review gate
- Compare main and this branch at 320, 390, 768, 1024 and 1440 CSS pixels; capture home, lobby, deck, rules, shop, profile and a running game.
- Confirm all existing navigation links, keyboard focus, 44px controls, contrast, reduced motion, no overflow and original card assets.
- Review visual hierarchy and typography, specifically avoid new borders/shadows where not necessary.
- Run existing fast/build/browser and scene-motion checks once against this branch. No merge before visual review. The active game/table geometry is deliberately unchanged in this pass; later refinements should be screenshot-driven.

## Verification to date
- TypeScript and integrated static production export passed for c892717 (19 pages).
- Mobile browser captures generated for all seven shared navigation routes, and a real mobile practice round. The navigation scenario exceeded its 600-second worker limit; the brand scenario later timed out waiting for a stable Start round control. These are incomplete acceptance runs, not passing suites.
- Recovered low-resolution mobile homepage and tabletop previews; original composition preserved. Follow-up arena CSS adjusts label legibility and disabled control contrast only, leaving geometry, motion and logic intact. Revalidate this follow-up before merging.
