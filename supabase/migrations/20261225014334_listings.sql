create table public.listings (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('resource', 'event')),
  title text not null check (char_length(title) between 3 and 140),
  category text not null check (category in (
    'Food & Essentials', 'Workspaces & Wi-Fi', 'Career & Workshops',
    'Health & Wellness', 'Family Support', 'Community Gatherings'
  )),
  neighborhood text not null check (char_length(neighborhood) between 1 and 60),
  address text not null default '' check (char_length(address) <= 200),
  transit_note text not null default '' check (char_length(transit_note) <= 200),
  cost text not null default 'Free' check (char_length(cost) between 1 and 60),
  schedule_text text not null default '' check (char_length(schedule_text) <= 300),
  -- [{"days":[1,2,3],"open":"09:00","close":"17:00"}], 0 = Sunday, San Francisco time.
  hours jsonb check (hours is null or jsonb_typeof(hours) = 'array'),
  event_date timestamptz,
  event_end timestamptz,
  what_to_know text[] not null check (
    cardinality(what_to_know) = 2 and char_length(array_to_string(what_to_know, '')) <= 600
  ),
  tags text[] not null default '{}' check (cardinality(tags) <= 10),
  source_url text check (source_url ~* '^https?://' and char_length(source_url) <= 2000),
  last_verified_at timestamptz not null default now(),
  flag_count int not null default 0 check (flag_count >= 0),
  submitted_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint event_needs_date check (type <> 'event' or event_date is not null),
  constraint event_ends_after_start check (event_end is null or event_end > event_date)
);

create index listings_event_date_idx on public.listings (event_date) where type = 'event';
create index listings_verified_idx on public.listings (last_verified_at desc);

create table public.listing_reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  kind text not null check (kind in ('verified', 'flagged')),
  reporter uuid not null,
  note text check (char_length(note) <= 500),
  reported_on date not null default (now() at time zone 'America/Los_Angeles')::date,
  created_at timestamptz not null default now(),
  unique (listing_id, reporter, kind, reported_on)
);

create table public.saved_listings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table public.ai_usage (
  caller text not null,
  hour timestamptz not null,
  calls int not null default 0,
  primary key (caller, hour)
);

alter table public.listings enable row level security;
alter table public.listing_reports enable row level security;
alter table public.saved_listings enable row level security;
alter table public.ai_usage enable row level security;

revoke all on public.listings, public.listing_reports, public.saved_listings, public.ai_usage
  from anon, authenticated;

-- submitted_by stays private; last_verified_at and flag_count can't be set by submitters.
grant select (id, type, title, category, neighborhood, address, transit_note, cost, schedule_text,
  hours, event_date, event_end, what_to_know, tags, source_url, last_verified_at, flag_count, created_at)
  on public.listings to anon, authenticated;
grant insert (type, title, category, neighborhood, address, transit_note, cost, schedule_text,
  hours, event_date, event_end, what_to_know, tags, source_url)
  on public.listings to authenticated;
grant all on public.listings, public.listing_reports, public.saved_listings, public.ai_usage to service_role;
grant select, insert, delete on public.saved_listings to authenticated;

create policy "Listings are public" on public.listings
  for select to anon, authenticated using (true);
create policy "Signed-in neighbors can submit" on public.listings
  for insert to authenticated with check (submitted_by = (select auth.uid()));
create policy "Own saves" on public.saved_listings
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create view public.active_listings with (security_invoker = true) as
  select id, type, title, category, neighborhood, address, transit_note, cost, schedule_text,
    hours, event_date, event_end, what_to_know, tags, source_url, last_verified_at, flag_count, created_at
  from public.listings
  where type = 'resource' or coalesce(event_end, event_date) >= now();
revoke all on public.active_listings from anon, authenticated;
grant select on public.active_listings to anon, authenticated, service_role;

-- One report per kind, listing, reporter and day. Guests are identified by a device id.
create function public.verify_listing(p_listing uuid, p_device uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_at timestamptz;
begin
  insert into public.listing_reports (listing_id, kind, reporter)
    values (p_listing, 'verified', coalesce(auth.uid(), p_device))
    on conflict do nothing;
  if found then
    update public.listings set last_verified_at = now() where id = p_listing;
  end if;
  select last_verified_at into v_at from public.listings where id = p_listing;
  return v_at;
end $$;

create function public.flag_listing(p_listing uuid, p_device uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  insert into public.listing_reports (listing_id, kind, reporter)
    values (p_listing, 'flagged', coalesce(auth.uid(), p_device))
    on conflict do nothing;
  if found then
    update public.listings set flag_count = flag_count + 1 where id = p_listing;
  end if;
  select flag_count into v_count from public.listings where id = p_listing;
  return v_count;
end $$;

create function public.add_flag_note(p_listing uuid, p_device uuid, p_note text)
returns void language sql security definer set search_path = '' as $$
  update public.listing_reports set note = left(trim(p_note), 500)
  where listing_id = p_listing and kind = 'flagged'
    and reporter = coalesce(auth.uid(), p_device)
    and reported_on = (now() at time zone 'America/Los_Angeles')::date;
$$;

create function public.consume_ai_quota(p_caller text, p_limit int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_calls int;
begin
  delete from public.ai_usage where hour < now() - interval '2 days';
  insert into public.ai_usage as u (caller, hour, calls)
    values (p_caller, date_trunc('hour', now()), 1)
    on conflict (caller, hour) do update set calls = u.calls + 1
    returning calls into v_calls;
  return v_calls <= p_limit;
end $$;

revoke execute on function public.verify_listing, public.flag_listing, public.add_flag_note,
  public.consume_ai_quota from public, anon, authenticated;
grant execute on function public.verify_listing, public.flag_listing, public.add_flag_note
  to anon, authenticated;
grant execute on function public.consume_ai_quota to service_role;
