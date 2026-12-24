# VeedUndo

Kerala's hyperlocal rental status board. *"Veed undo?"* — Is there a house?

## Tech Stack

- **Frontend:** Next.js 16 + Tailwind CSS
- **Database:** Supabase (Postgres + Auth + RLS)
- **Images:** Cloudflare R2 (zero egress)
- **Deploy:** Vercel + GitHub Actions

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** and run these files from `supabase/`, in this order:
   1. `schema.sql`
   2. `phase1-listing-mode.sql`
   3. `phase2-property-details.sql`
   4. `phase3-5.sql`
   5. `phase4-land-commercial.sql`
   6. `phase5-search.sql`
   7. `phase6-trust.sql`
   8. `phase6-whatsapp.sql`
   9. `phase-location-hierarchy.sql`
   10. `phase-rented-autohide.sql`
   11. `phase-rented-visibility.sql`
   12. `saved-listings.sql`
   13. `phase7-security.sql`
3. Keep **Confirm email** enabled under **Authentication**. Listing ownership is matched by email address.
4. Copy your project URL, anon key and service role key

An existing database only needs `phase7-security.sql`. Deploy the matching frontend at the same time.

### 2. Cloudflare R2

1. Create an R2 bucket at [dash.cloudflare.com](https://dash.cloudflare.com)
2. Generate an API token with Object Read & Write permissions
3. Set a public access domain for serving images

### 3. Frontend

```bash
cd frontend
cp .env.local.example .env.local
# Fill in your Supabase + R2 credentials
npm install
npm run dev
```

`SUPABASE_SERVICE_ROLE_KEY` is required for edit, delete, renew, confirm and mark rented. It is server-only: never prefix it with `NEXT_PUBLIC_`.

### 4. Auth Callback

Add `http://localhost:3000/auth/callback` to your Supabase **Authentication > URL Configuration > Redirect URLs**.

### 5. Deploy

1. Push to GitHub
2. Connect to Vercel
3. Add env vars in Vercel project settings
4. Add `https://your-domain.com/auth/callback` to Supabase redirect URLs

## Tests

```bash
supabase/test/run.sh   # database permissions and triggers, needs Docker
cd frontend && npm run e2e   # screens at phone width, needs Docker and Google Chrome
```

## Features

- **Email + password sign-in**
- **Post listings** — locality, rent, house type, photos (compressed)
- **Browse & filter** — by locality, rent range, type, owner/broker
- **Auto-expire** — rentals after 10 days, sales after 90; pg_cron sweeps hourly
- **Renew** — restart that period from the dashboard
- **Private contacts** — email and phone are shown to signed-in users only
- **Duplicate check** — warns on similar listings before post
- **Crowd-flag** — 3 reports auto-hide listing, poster can confirm
- **Mark rented** — one-tap from dashboard
- **Owner/broker badge** — filter and visual indicator

## Free Tier Budget

| Service | Limit | Usage |
|---|---|---|
| Supabase DB | 500MB | Text/metadata only |
| Supabase MAU | 50K | Signed-in users |
| Cloudflare R2 | 10GB, 0 egress | Compressed images |
| Vercel | Free tier | Static + SSR |
| GitHub Actions | Free (public) | Keep-alive cron |

## Project Structure

```
├── frontend/           # Next.js app
│   ├── src/app/        # Pages (browse, post, auth, dashboard, listing)
│   ├── src/components/ # PostForm, ListingCard, BrowseFilters
│   └── src/lib/        # Supabase client, owner checks, types, compression
├── scraper/            # Weekly MagicBricks import
├── supabase/           # Schema and migrations (order above), test/
└── .github/workflows/
    ├── scraper.yml       # Weekly scraper run
    └── supabase-ping.yml # Supabase ping + failure alerting
```
