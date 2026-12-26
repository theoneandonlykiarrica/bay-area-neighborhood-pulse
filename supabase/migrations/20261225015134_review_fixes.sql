-- Browsers and Edge Functions read these fields, so malformed values must never be stored.
create function public.valid_hours(p_hours jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare v_row jsonb;
begin
  if jsonb_typeof(p_hours) <> 'array' or jsonb_array_length(p_hours) > 14 then return false; end if;
  for v_row in select value from jsonb_array_elements(p_hours) loop
    if jsonb_typeof(v_row) is distinct from 'object'
      or jsonb_typeof(v_row -> 'days') is distinct from 'array'
      or jsonb_typeof(v_row -> 'open') is distinct from 'string'
      or jsonb_typeof(v_row -> 'close') is distinct from 'string'
      or (v_row ->> 'open') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      or (v_row ->> 'close') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    then return false; end if;
    if exists (
      select 1 from jsonb_array_elements(v_row -> 'days') as d (value)
      where d.value not in ('0', '1', '2', '3', '4', '5', '6')
    ) then return false; end if;
  end loop;
  return true;
end $$;

alter table public.listings
  add constraint hours_are_valid check (hours is null or public.valid_hours(hours)),
  add constraint event_dates_in_range check (
    (event_date is null or event_date between '2000-01-01 00:00+00' and '2100-01-01 00:00+00')
    and (event_end is null or event_end between '2000-01-01 00:00+00' and '2100-01-01 00:00+00')
  );

-- Finds the flag even if midnight passed or the guest signed in before sending the note.
create or replace function public.add_flag_note(p_listing uuid, p_device uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.listing_reports set note = left(trim(p_note), 500)
  where id = (
    select id from public.listing_reports
    where listing_id = p_listing and kind = 'flagged'
      and reporter in (auth.uid(), p_device)
      and created_at > now() - interval '2 days'
    order by created_at desc limit 1
  );
  if not found then raise exception 'No recent flag to add a note to'; end if;
end $$;
