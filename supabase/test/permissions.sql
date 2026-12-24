-- Assertions on what each role can do. Any failure aborts with a non-zero exit.
create function public.expect_denied(q text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'expected "permission denied": %', q;
exception when insufficient_privilege then null;
end $$;

insert into listings (id, sub_district_id, rent_min, rent_max, house_type, poster_type, poster_email, poster_phone, expires_at)
select '00000000-0000-0000-0000-000000000002', id, 1, 2, '1bhk', 'owner', 'other@x.com', '9000000000', now() + interval '1 day'
from sub_districts limit 1;

-- Owner posts, trying to set server-controlled fields
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","email":"owner@x.com"}';
insert into listings (id, sub_district_id, rent_min, rent_max, house_type, poster_type, poster_email, poster_phone,
                      expires_at, status, verified_owner, flag_count, flag_threshold, source)
select '00000000-0000-0000-0000-000000000001', id, 1, 2, '1bhk', 'owner', 'owner@x.com', '9876543210',
       now() + interval '10 years', 'flagged', true, -100, 1000, 'scraped'
from sub_districts limit 1;

select expect_denied($$ update listings set verified_owner = true $$);
select expect_denied($$ delete from listings $$);
select expect_denied($$ select poster_email from listings $$);
do $$ begin
  assert (select count(*) from my_listings()) = 1, 'my_listings must return only own rows';
  assert (select status = 'active' and not verified_owner and flag_count = 0 and flag_threshold = 3
            and source is null and expires_at < now() + interval '11 days'
          from my_listings()), 'server-controlled fields must be reset on insert';
  assert (select phone from listing_contact('00000000-0000-0000-0000-000000000002')) = '9000000000', 'signed-in contact';
end $$;

-- Anonymous visitors
set role anon;
set request.jwt.claims = '';
select id, status, source, rented_at, description_tsv from listings limit 1;
select expect_denied($$ select poster_email from listings $$);
select expect_denied($$ select poster_phone from listings $$);
select expect_denied($$ select poster_whatsapp from listings $$);
select expect_denied($$ select * from my_listings() $$);
select expect_denied($$ select * from listing_contact('00000000-0000-0000-0000-000000000001') $$);

-- Three different users flag the listing
set role authenticated;
set request.jwt.claims = '{"email":"f1@x.com"}';
insert into listing_flags (listing_id, flagger_email) values ('00000000-0000-0000-0000-000000000001', 'f1@x.com');
set request.jwt.claims = '{"email":"f2@x.com"}';
insert into listing_flags (listing_id, flagger_email) values ('00000000-0000-0000-0000-000000000001', 'f2@x.com');
reset role;
do $$ begin
  assert (select status = 'active' and flag_count = 2 from listings where id = '00000000-0000-0000-0000-000000000001'),
    'two flags must be counted and keep the listing live';
end $$;
set role authenticated;
set request.jwt.claims = '{"email":"f3@x.com"}';
insert into listing_flags (listing_id, flagger_email) values ('00000000-0000-0000-0000-000000000001', 'f3@x.com');
reset role;
do $$ begin
  assert (select status = 'flagged' and flag_count = 3 from listings where id = '00000000-0000-0000-0000-000000000001'),
    'third flag must hide the listing';
  assert to_regprocedure('public.confirm_listing(uuid,text)') is null, 'confirm_listing must be gone';
end $$;

-- Owner still sees a hidden listing
set role authenticated;
set request.jwt.claims = '{"email":"owner@x.com"}';
do $$ begin
  assert (select status from my_listings()) = 'flagged', 'owner must see flagged listing';
  assert not exists (select 1 from listing_contact('00000000-0000-0000-0000-000000000001')), 'no contact for hidden listing';
end $$;
