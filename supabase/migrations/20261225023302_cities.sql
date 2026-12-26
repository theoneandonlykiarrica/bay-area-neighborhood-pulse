alter table public.listings
  add column city text not null default 'San Francisco'
    check (city in ('San Francisco', 'Oakland', 'San Jose', 'Berkeley')),
  drop constraint listings_neighborhood_check,
  add constraint listings_neighborhood_check check (char_length(neighborhood) <= 60);

grant select (city) on public.listings to anon, authenticated;
grant insert (city) on public.listings to authenticated;

create or replace view public.active_listings with (security_invoker = true) as
  select id, type, title, category, neighborhood, address, transit_note, cost, schedule_text,
    hours, event_date, event_end, what_to_know, tags, source_url, last_verified_at, flag_count, created_at,
    eligibility, source_type, phone, city
  from public.listings
  where type = 'resource' or coalesce(event_end, event_date) >= now();
