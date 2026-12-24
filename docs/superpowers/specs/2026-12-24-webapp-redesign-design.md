# VeedUndo web app redesign

Approved by the owner on 2026-12-24 ("Yes, go ahead").

## Intent

Redesign every screen: browse, listing, post, sign-in, dashboard, saved, account and the info pages.
The owner asked for a complete redesign and did not say what is wrong with the current one.
Working reading, from `PRODUCT.md`: a warm, local, phone-first rental board that anyone who uses WhatsApp can use.

## Goals

- **Home:** choose a district, then see homes straight away. Filters open from the bottom of the screen on phones.
- **Listing cards:** large photo, price, place, type, owner or broker, and how fresh the listing is.
- **Listing page:** photos first. WhatsApp and Call stay fixed at the bottom. Signed-out visitors see one "Sign in to contact" button.
- **Post:** one short page, photos first, finished in under a minute.
- **My listings:** days left on each home, with one-tap Renew and Rented.
- **Look:** clean and classy. Keep the orange and cream identity, with bigger text and touch targets.
- **Navigation:** flat, full-width bars with square edges. No floating rounded pill.
- **Motion:** a few purposeful animations.

## Design system (added 2026-12-24 at the owner's request)

Preview: `2026-12-24-design-preview.html`, in this folder.

| Token | Light | Dark |
|---|---|---|
| Canvas | `#FAF6F0` | `#151210` |
| Surface | `#FFFFFF` | `#1F1B18` |
| Ink | `#1C1917` | `#F5F0E8` |
| Muted | `#57534E` | `#B8AFA3` |
| Line | `#E8DFD3` | `#35302A` |
| Accent / text on it | `#C2410C` / `#FFFFFF` | `#F97316` / `#1C1917` |

- **Type:** Newsreader for headings and prices, Plus Jakarta Sans for everything else. 16px base.
- **Shape:** 8px controls, 12px cards, hairline borders, almost no shadow.
- **Motion:** 150ms press and hover, 250ms navigation underline, 350ms sheet and card entrance, easing `cubic-bezier(.2,.8,.2,1)`. CSS only. All off under reduced motion.

## Non-goals and anti-goals

- No change to the database, its permissions, API routes, listing rules or the scraper.
- No new identity, logo or colour family.
- It fails if it looks like a generic SaaS dashboard, adds steps to posting or browsing, or hides price or place.

## Constraints

- Existing stack: Next.js 16, Tailwind CSS 4, Supabase. Read `node_modules/next/dist/docs/` before writing Next.js code.
- Public queries select `LISTING_COLUMNS`; contact details come only from `listing_contact`; the dashboard uses `my_listings`.
- Phone is the primary screen. Light and dark themes both stay. Reduced motion is respected.
- English interface for Malayalam-speaking users.

## Approaches

| Approach | Trade-off |
|---|---|
| **Restyle and re-lay out the existing screens (chosen)** | Keeps working data code and the recent security fixes. Old structure limits how far layout can move. |
| Rebuild the frontend from scratch | Cleanest result. Rewrites working auth, queries and owner actions, so bugs can return. |
| New visual identity first, then screens | Most distinctive. Slower, and it was offered to the owner, who did not ask for it. |

## Order of work

The uncommitted security fixes are committed and deployed first, so the redesign starts from a clean tree.

## Left to the builder

Type scale, spacing, component boundaries, icon use and the remaining motion, within `PRODUCT.md`.
`DESIGN.md` is updated to match what is built.
