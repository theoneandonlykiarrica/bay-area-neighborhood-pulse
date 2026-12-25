-- An imported listing its source no longer confirms has a null imported_at. It stays hidden, not deleted, so saves survive if it returns.
grant select (external_id, imported_at) on public.listings to anon, authenticated;

alter policy "Listings are public" on public.listings
  using (external_id is null or imported_at is not null);

create or replace view public.active_listings with (security_invoker = true) as
  select id, type, title, category, neighborhood, address, transit_note, cost, schedule_text,
    hours, event_date, event_end, what_to_know, tags, source_url, last_verified_at, flag_count, created_at,
    eligibility, source_type, phone, city, second_source_url
  from public.listings
  where (type = 'resource' or coalesce(event_end, event_date) >= now())
    and (external_id is null or imported_at is not null);
