alter table public.listings
  add column second_source_url text check (second_source_url ~* '^https?://' and char_length(second_source_url) <= 2000),
  add column external_id text unique,
  add column imported_at timestamptz;

-- Submitters can't set any of these.
grant select (second_source_url) on public.listings to anon, authenticated;

create or replace view public.active_listings with (security_invoker = true) as
  select id, type, title, category, neighborhood, address, transit_note, cost, schedule_text,
    hours, event_date, event_end, what_to_know, tags, source_url, last_verified_at, flag_count, created_at,
    eligibility, source_type, phone, city, second_source_url
  from public.listings
  where type = 'resource' or coalesce(event_end, event_date) >= now();

-- The scheduled import proves itself with this token. Only the database and Edge Functions can read it.
create schema if not exists private;
create table private.import_token (token uuid primary key default gen_random_uuid());
insert into private.import_token default values;

create function public.is_import_token(p_token text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.import_token where token::text = p_token);
$$;
revoke execute on function public.is_import_token from public, anon, authenticated;
grant execute on function public.is_import_token to service_role;
