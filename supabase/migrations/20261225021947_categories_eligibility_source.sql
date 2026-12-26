alter table public.listings
  drop constraint listings_category_check,
  add constraint listings_category_check check (category in (
    'Food & Essentials', 'Food Banks', 'Workspaces & Wi-Fi', 'Career & Workshops',
    'Health & Wellness', 'Hospitals & Clinics', 'Family Support', 'Schools & Youth',
    'Community Gatherings', 'Parks & Outdoors', 'Libraries & Museums', 'Churches & Faith',
    'Legal Aid & Attorneys', 'Tax Services & Offices', 'City & State Services', 'Nonprofits'
  )),
  add column eligibility text not null default '' check (char_length(eligibility) <= 200),
  add column source_type text not null default 'community_submitted'
    check (source_type in ('official_dataset', 'scraped', 'community_submitted'));

-- Submitters can't set source_type, so in-app submissions always stay community_submitted.
grant select (eligibility, source_type) on public.listings to anon, authenticated;
grant insert (eligibility) on public.listings to authenticated;

create or replace view public.active_listings with (security_invoker = true) as
  select id, type, title, category, neighborhood, address, transit_note, cost, schedule_text,
    hours, event_date, event_end, what_to_know, tags, source_url, last_verified_at, flag_count, created_at,
    eligibility, source_type
  from public.listings
  where type = 'resource' or coalesce(event_end, event_date) >= now();
