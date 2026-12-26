alter table public.listings
  add column phone text not null default '' check (phone ~ '^([0-9+(][0-9 ()+.x-]{2,29})?$');

grant select (phone), insert (phone) on public.listings to authenticated;
grant select (phone) on public.listings to anon;

create or replace view public.active_listings with (security_invoker = true) as
  select id, type, title, category, neighborhood, address, transit_note, cost, schedule_text,
    hours, event_date, event_end, what_to_know, tags, source_url, last_verified_at, flag_count, created_at,
    eligibility, source_type, phone
  from public.listings
  where type = 'resource' or coalesce(event_end, event_date) >= now();
