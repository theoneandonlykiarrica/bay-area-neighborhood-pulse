-- Raises the row cap so split shifts on every day fit. Keep in step with MAX_HOURS_ROWS in domain.ts.
create or replace function public.valid_hours(p_hours jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare v_row jsonb;
begin
  if jsonb_typeof(p_hours) <> 'array' or jsonb_array_length(p_hours) > 50 then return false; end if;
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
