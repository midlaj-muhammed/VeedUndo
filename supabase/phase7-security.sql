-- VeedUndo Phase 7: fix flag auto-hide, lock down writes and contact details.
-- Run in the Supabase SQL Editor AFTER all other files. Safe to run more than once.
-- Deploy the matching frontend at the same time: the old one cannot read listings after this.

begin;

-- Columns the app and scraper already use
alter table listings add column if not exists source text;
alter table listings add column if not exists source_url text;
alter table listings add column if not exists rented_at timestamptz;

-- ---- Flag auto-hide ----
-- The old triggers ran as the flagger, so RLS stopped them counting or updating anything.
drop trigger if exists on_flag_insert on listing_flags;
drop trigger if exists trg_auto_flag on listing_flags;
drop function if exists auto_flag_listing();
drop function if exists check_auto_flag();

create or replace function apply_listing_flag() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  total integer;
begin
  -- Serialise concurrent flags so none is missed from the count
  perform 1 from listings where id = new.listing_id for no key update;
  select count(*) into total from listing_flags where listing_id = new.listing_id;
  update listings
  set flag_count = total,
      status = case when status = 'active' and total >= flag_threshold then 'flagged' else status end
  where id = new.listing_id;
  return new;
end $$;

drop trigger if exists trg_apply_flag on listing_flags;
create trigger trg_apply_flag after insert on listing_flags
  for each row execute function apply_listing_flag();

-- ---- Writes ----
-- Trusted the caller-supplied email. The app never used it.
drop function if exists confirm_listing(uuid, text);

-- Owner changes go through the API routes (service role) only
drop policy if exists "Owners can update own listings" on listings;
revoke update, delete on listings from anon, authenticated;

-- Server-controlled fields on insert. The service role (scraper) is not affected.
create or replace function listing_insert_defaults() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.status := 'active';
    new.flag_count := 0;
    new.flag_threshold := 3;
    new.verified_owner := false;
    new.quality_score := 0;
    new.source := null;
    new.source_url := null;
    new.rented_at := null;
    new.created_at := now();
    new.renewed_at := now();
    new.expires_at := now() + case when new.listing_mode = 'sell' then interval '90 days' else interval '10 days' end;
  end if;
  return new;
end $$;

drop trigger if exists trg_listing_insert_defaults on listings;
create trigger trg_listing_insert_defaults before insert on listings
  for each row execute function listing_insert_defaults();

-- Trigger functions only; triggers still fire without this privilege
revoke execute on function apply_listing_flag(), listing_insert_defaults() from public, anon, authenticated;

-- ---- Reads ----
-- poster_email, poster_phone and poster_whatsapp are private.
-- A column added later is NOT readable until it is added to this grant
-- (and to LISTING_COLUMNS in frontend/src/lib/types.ts).
revoke select on listings from anon, authenticated;
grant select (
  id, sub_district_id, listing_mode, property_category, house_type, poster_type, status,
  rent_min, rent_max, price, description, description_tsv, bedrooms, furnishing, area_sqft,
  plot_area_acres, road_frontage_ft, zoning, built_up_sqft, floor_number, parking,
  verified_owner, flag_threshold, quality_score, flag_count, image_urls, source, source_url,
  expires_at, renewed_at, rented_at, created_at
) on listings to anon, authenticated;

-- This policy read listings.poster_email as the caller. Nothing in the app reads flags.
drop policy if exists "Listing owners can read flags" on listing_flags;

-- Contact details for a live listing, signed-in users only
create or replace function listing_contact(p_listing_id uuid)
returns table (email text, phone text, whatsapp text)
language sql stable security definer set search_path = public as $$
  select poster_email, poster_phone, poster_whatsapp
  from listings
  where id = p_listing_id and status = 'active' and auth.email() is not null
$$;

-- The dashboard's view of the caller's own listings, in every status
create or replace function my_listings() returns setof listings
language sql stable security definer set search_path = public as $$
  select * from listings where poster_email = auth.email()
$$;

revoke execute on function listing_contact(uuid), my_listings() from public, anon;
grant execute on function listing_contact(uuid), my_listings() to authenticated;

commit;
