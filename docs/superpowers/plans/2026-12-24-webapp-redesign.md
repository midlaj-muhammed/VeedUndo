# VeedUndo Web App Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign every screen of VeedUndo as a warm, phone-first rental board without changing the database or API rules.

**Architecture:** Restyle and re-lay out the existing Next.js screens. A small set of tokens and shared components (bottom sheet, card, formatters) replaces per-screen styling. Phone-viewport Playwright tests, run against real Postgres and PostgREST with a fake auth server, keep the existing flows working.

**Tech Stack:** Next.js 16.2, React 19, Tailwind CSS 4, Supabase JS 2, lucide-react (already installed), `@playwright/test` (new dev dependency).

**Spec:** `docs/superpowers/specs/2026-12-24-webapp-redesign-design.md`

**Precondition:** the uncommitted security fixes are committed, merged and deployed. Work on a new branch from that commit. After the deploy, apply stage 2 of `supabase/phase7-security.sql` (the `revoke select` block).

## Global Constraints

- No change to the database, its permissions, API routes, listing rules or the scraper.
- Keep the orange and cream identity. No new logo or colour family.
- Phone is the primary screen: verify at 360×800. No horizontal scroll. Buttons, links and inputs are at least 44px tall (48px for primary actions).
- Light and dark themes both work. Text contrast is at least 4.5:1. Reduced motion is respected.
- Design system: the token table in the spec, shown in `docs/superpowers/specs/2026-12-24-design-preview.html`.
- Headings and prices in Newsreader, everything else in Plus Jakarta Sans. Radius 8px on controls, 12px on cards. Hairline borders, no pill shapes.
- Motion is CSS only: 150ms press and hover, 250ms nav underline, 350ms sheet and card entrance, easing `cubic-bezier(.2,.8,.2,1)`. All off under reduced motion.
- Public queries select `LISTING_COLUMNS`; contacts come only from `rpc("listing_contact")`; the dashboard uses `rpc("my_listings")`.
- English interface copy.
- Read the relevant guide in `frontend/node_modules/next/dist/docs/` before writing Next.js code.

## Review Focus

1. Search text such as `2bhk, near bus (furnished) & parking` shows results or "No homes", never "Failed to load listings". (Task 3)
2. Posting with no photo publishes the listing. Today it fails with "Image upload failed". (Task 5)
3. WhatsApp entered as `+91 98765 43210` or `098765 43210` opens `https://wa.me/919876543210`. (Task 4)
4. A 2000-character description without spaces and a price of 999999999 cause no horizontal scroll at 360px. (Task 3)
5. Signed out, tapping the heart or Post leads to sign-in and then back to the same place. (Tasks 3 and 5)

---

### Task 1: Phone-viewport safety net

**Files:**
- Create: `frontend/playwright.config.ts`, `frontend/e2e/{up.sh,down.sh,gateway.mjs,seed.ts,helpers.ts,flows.spec.ts}`
- Modify: `frontend/package.json` (dev dependency, `"e2e"` script), `frontend/.gitignore` (`test-results/`, `playwright-report/`)

**Interfaces:**
- Produces: `npm run e2e`. In `helpers.ts`: `signIn(page: Page, email: string): Promise<void>`, `seedListing(overrides?: object): Promise<string>` (listing id, inserted as its owner `a@x.com`), `expectFitsPhone(page: Page): Promise<void>` (asserts `scrollWidth <= 360` and every visible `main` button, link and input is at least 44px tall).

- [ ] **Step 1: Add the harness**

`up.sh` starts `postgres:17-alpine` and `postgrest/postgrest:v12.2.8` in Docker, applies `supabase/test/stubs.sql` then the migrations in README order (dropping the `pg_cron` line), and creates an `authenticator` login role granted `anon, authenticated, service_role`. `gateway.mjs` listens on `127.0.0.1:54321`, proxies `/rest/v1` to PostgREST, and answers `/auth/v1/user` and `/auth/v1/token` from HS256 JWTs signed with a test-only secret. A working copy from the fixes session may still be in `/tmp/claude-1000/s/170563101705/scratchpad/e2e/`.

Config: one project, viewport 360×800, `webServer` runs `npm run build && npx next start -p 3111` with the test Supabase URL and keys. `down.sh` stops only the containers `up.sh` started.

- [ ] **Step 2: Write characterization tests in `flows.spec.ts`**

```ts
test("browse shows a listing with its price");              // getByText("₹7,000")
test("signed-out listing offers sign-in, hides contacts");  // link /sign in/i with href containing "next=/listing/"; no "9000000001"
test("sign-in returns to the listing and shows the phone"); // link /9000000001|call/i
test("owner renews and marks rented from My listings");     // buttons "Renew", "Rented"
test("filtering by district narrows results");
```

Locate by role and visible text only, so the tests survive restyling.

- [ ] **Step 3: Run on the unchanged UI**

Run: `cd frontend && npm run e2e`
Expected: 5 passed. If one fails, fix the test, not the app.

- [ ] **Step 4: Commit** `test: add phone-viewport e2e harness`

---

### Task 2: Tokens, type and app shell

**Files:**
- Rewrite: `frontend/src/app/globals.css`, `frontend/src/app/layout.tsx`, `frontend/src/components/Navbar.tsx`
- Delete: `frontend/src/components/ui/button.tsx`, `ui/gooey-input.tsx`, `gooey-input-demo.tsx`
- Modify: `frontend/src/components/ThemeToggle.tsx`, `frontend/package.json`
- Test: `frontend/e2e/shell.spec.ts`

**Interfaces:**
- Produces CSS classes `.btn .btn-primary .btn-secondary .btn-destructive .card .input .label .chip .chip-on .badge`, keeping the existing `--color-*` variable names, plus `--color-primary-fill` and `--color-on-primary`.
- Produces `<Navbar back?: boolean title?: string />`; bottom bar items Home `/`, Post `/post`, My homes `/dashboard`, Account `/account` (`/auth` when signed out).

- [ ] **Step 1: Write the failing tests**

```ts
test("primary text pairs meet 4.5:1 in both themes");   // computed colours of body text, muted text and .btn-primary
test("bottom bar has Home, Post, My homes, Account");   // getByRole("navigation", { name: "Main" })
test("home fits a phone");                              // expectFitsPhone
test("top bar is flat and full width");                 // width 360, x 0, border-radius 0
test("reduced motion turns animation off");             // emulateMedia; animation-duration under 1ms
```

- [ ] **Step 2: Run** `npm run e2e -- shell`. Expected: FAIL.

- [ ] **Step 3: Implement**

Tokens: take the values from the spec table; `--color-primary-fill` and `--color-on-primary` are its accent pair. Base font 16px. Keep Newsreader and Plus Jakarta Sans; remove Geist Mono. Remove the shadcn and `tw-animate-css` imports and their token block, then uninstall `shadcn`, `tw-animate-css`, `@base-ui/react`, `class-variance-authority`.

Shell: flat full-width top bar, 56px, square edges, hairline bottom border (logo, theme, Saved). From 640px up it carries the links, with an underline that slides to the active one. The phone bottom bar is flat too, with a line that slides above the active item. No hamburger, no floating pill, no raised Post circle. Footer shows About, Contact, Privacy and Terms at every width. Icons come from `lucide-react`.

- [ ] **Step 4: Run** `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(ui): new tokens and app shell`

---

### Task 3: Home, filters and listing card

**Files:**
- Create: `frontend/src/components/Sheet.tsx`, `frontend/src/lib/format.ts`
- Rewrite: `frontend/src/app/page.tsx` (render and filter state only; keep the query), `components/BrowseFilters.tsx`, `components/ListingCard.tsx`
- Delete: `frontend/src/components/DropdownPortal.tsx`
- Test: `frontend/e2e/home.spec.ts`

**Interfaces:**
- Produces: `Sheet({ open: boolean; onClose: () => void; title: string; children: React.ReactNode })` built on `<dialog>` `showModal()`.
- Produces in `format.ts`: `priceText(l: Pick<Listing,"listing_mode"|"price"|"rent_min"|"rent_max">): string`, `placeText(l: ListingWithLocation): string`, `statusLabel(l: Pick<Listing,"status"|"listing_mode">): string` (returns `"Sold"` for a rented `sell` listing), `searchTerms(raw: string): string[]` (strips `,()&|!:*'"\%`).
- Keeps the exported `Filters` type unchanged.

- [ ] **Step 1: Write the failing tests**

```ts
test("searchTerms strips query syntax");                  // "2bhk, (near) & bus" → ["2bhk","near","bus"]
test("punctuation in search never errors");               // no "Failed to load listings"
test("filters open in a dialog and narrow results");      // getByRole("dialog", { name: "Filters" })
test("a saved-search link applies its filters");          // goto("/?districtId=<other>") → "No homes"
test("long description and huge price fit a phone");      // expectFitsPhone
test("signed-out heart goes to /auth?next=/");
```

- [ ] **Step 2: Run** `npm run e2e -- home`. Expected: FAIL.

- [ ] **Step 3: Implement**

No hero. Order: district selector, Rent/Sale switch, search, "Filters (n)" button, results. The district is remembered in `localStorage["veedundo-district"]`; URL query keys matching `Filters` override it (read with `useSearchParams` inside `Suspense`). All other filters, "Near me", "Save search" and "Clear all" live in the sheet. Card: 4:3 photo, price first and largest, then type and place, owner/broker badge, "Posted …" freshness, heart and share at 44px. Cards fade up with a 40ms stagger on first load, the photo zooms slightly on hover, the heart pops on save, and the sheet slides up (`@starting-style` on the dialog).

- [ ] **Step 4: Run** `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(ui): new home, filter sheet and listing card`

---

### Task 4: Listing page

**Files:**
- Rewrite: `frontend/src/components/ListingDetailClient.tsx`
- Modify: `frontend/src/app/listing/[id]/page.tsx` (layout only), `components/ImageLightbox.tsx`, `lib/format.ts`
- Test: `frontend/e2e/listing.spec.ts`

**Interfaces:**
- Consumes: `priceText`, `placeText`, `statusLabel`.
- Produces: `waNumber(raw: string): string | null` (digits only, last 10, prefixed `91`; `null` if fewer than 10).

- [ ] **Step 1: Write the failing tests**

```ts
test("waNumber normalises Indian numbers");             // "+91 98765 43210", "098765 43210" → "919876543210"; "123" → null
test("signed out: one sticky Sign in to contact");      // exactly one such link, inside the viewport after scrolling
test("signed in: WhatsApp and Call stay visible");      // href "https://wa.me/919876543210", "tel:..."
test("rented sale listing reads Sold");
test("page fits a phone");
```

- [ ] **Step 2: Run** `npm run e2e -- listing`. Expected: FAIL.

- [ ] **Step 3: Implement**

Order: swipeable photos (CSS scroll-snap), price, type and place, badges and freshness, facts grid, description, report link. The contact bar is fixed at the bottom and replaces the bottom nav on this route. With no phone or WhatsApp it shows an Email button.

- [ ] **Step 4: Run** `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(ui): new listing page`

---

### Task 5: Post in under a minute

**Files:**
- Rewrite: `frontend/src/components/PostForm.tsx`, `frontend/src/app/post/page.tsx`
- Test: `frontend/e2e/post.spec.ts`

**Interfaces:**
- Consumes: `expiresAt(mode)`, `CATEGORY_HOUSE_TYPES`, `RENT_HOUSE_TYPES`, `SELL_HOUSE_TYPES`.
- Keeps the inserted columns and the `/api/duplicates` and `/api/upload` request shapes.

- [ ] **Step 1: Write the failing tests**

```ts
test("posts without a photo and no upload request is made");
test("posts with a photo");                                 // page.route("**/api/upload") → { urls: [] }
test("rent max below min is refused with a message");       // "Max rent must be at least min rent"
test("double tap creates one listing");
test("signed out: sign-in link returns to /post");
```

- [ ] **Step 2: Run** `npm run e2e -- post`. Expected: FAIL.

- [ ] **Step 3: Implement**

One page: photos, Rent out/Sell, type chips, price, district and area, contact, description. Everything else sits in `<details>` "More details". Numeric fields use `inputMode="numeric"`. Skip `/api/upload` when there are no photos. Set `submitting` before the duplicate check. Page heading is "Post your home". Native `<select>` replaces the custom dropdown.

- [ ] **Step 4: Run** `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(ui): one-page post form, photos optional`

---

### Task 6: My listings

**Files:**
- Rewrite: `frontend/src/app/dashboard/page.tsx`
- Test: `frontend/e2e/dashboard.spec.ts`

**Interfaces:**
- Consumes: `Sheet`, `priceText`, `placeText`, `statusLabel`, `daysLeft`.

- [ ] **Step 1: Write the failing tests**

```ts
test("each home shows days left with one-tap Renew and Rented");  // "10 days left"
test("sale listing price can be edited");                         // dialog "Edit listing" has field "Price (₹)"
test("sale listing marked done shows Sold");
test("delete asks first");
test("saved searches sit inside main and open filtered results");
```

- [ ] **Step 2: Run** `npm run e2e -- dashboard`. Expected: FAIL.

- [ ] **Step 3: Implement**

Card per home: photo, price, place, a large days-left line, Renew and Rented (or Sold) side by side, Edit and Delete secondary. A flagged home shows "Confirm it is still available". Edit opens in `Sheet`; sale listings edit price, rent listings edit min and max; furnishing is sent only for residential types.

- [ ] **Step 4: Run** `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(ui): new My listings`

---

### Task 7: Sign-in, account, saved and info pages

**Files:**
- Modify: `frontend/src/app/{auth,account,saved,about,contact,privacy,terms}/page.tsx`, `app/not-found.tsx`
- Test: `frontend/e2e/pages.spec.ts`

**Interfaces:**
- Keeps `nextPath()` and the `?next=` behaviour.

- [ ] **Step 1: Write the failing tests**

```ts
test("sign-up without a session says Check your email");    // route auth/v1/signup to return a user with no session
test("forgot password confirms the request");               // "If that email has an account, we sent a link"
test("?next=//evil.com stays on the site");
test("every static and account route fits a phone");
```

- [ ] **Step 2: Run** `npm run e2e -- pages`. Expected: FAIL.
- [ ] **Step 3: Implement** with the Task 2 classes. Account links to Saved, About, Contact, Privacy and Terms, and has Log out.
- [ ] **Step 4: Run** `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(ui): restyle sign-in, account, saved and info pages`

---

### Task 8: Cleanup and review

**Files:**
- Modify: `DESIGN.md`, `frontend/package.json`, `README.md` (the `npm run e2e` line)

- [ ] **Step 1:** Run `grep -rn "motion/react\|DropdownPortal\|card-base" frontend/src`. Expected: no output. Then `npm uninstall motion`.
- [ ] **Step 2:** Run `npx tsc --noEmit && npm run build && npm run e2e`. Expected: all pass.
- [ ] **Step 3:** Screenshot every route at 360×800 in both themes and at 1280px, and show them to the owner.
- [ ] **Step 4:** Run a Lighthouse accessibility audit on `/`, a listing and `/post`. Expected: 95 or higher.
- [ ] **Step 5:** Rewrite `DESIGN.md` to match what was built. Commit `docs: design system for the redesign`
