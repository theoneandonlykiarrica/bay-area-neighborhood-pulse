-- Verifying and flagging now need an account, so one person can't repeat reports with made-up device ids.
drop function public.verify_listing(uuid, uuid);
drop function public.flag_listing(uuid, uuid);
drop function public.add_flag_note(uuid, uuid, text);

create function public.verify_listing(p_listing uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_at timestamptz;
begin
  insert into public.listing_reports (listing_id, kind, reporter)
    values (p_listing, 'verified', auth.uid())
    on conflict do nothing;
  if found then
    update public.listings set last_verified_at = now() where id = p_listing;
  end if;
  select last_verified_at into v_at from public.listings where id = p_listing;
  return v_at;
end $$;

create function public.flag_listing(p_listing uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  insert into public.listing_reports (listing_id, kind, reporter)
    values (p_listing, 'flagged', auth.uid())
    on conflict do nothing;
  if found then
    update public.listings set flag_count = flag_count + 1 where id = p_listing;
  end if;
  select flag_count into v_count from public.listings where id = p_listing;
  return v_count;
end $$;

-- Finds the flag even if midnight passed before the note was sent.
create function public.add_flag_note(p_listing uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.listing_reports set note = left(trim(p_note), 500)
  where id = (
    select id from public.listing_reports
    where listing_id = p_listing and kind = 'flagged'
      and reporter = auth.uid()
      and created_at > now() - interval '2 days'
    order by created_at desc limit 1
  );
  if not found then raise exception 'No recent flag to add a note to'; end if;
end $$;

revoke execute on function public.verify_listing, public.flag_listing, public.add_flag_note
  from public, anon, authenticated;
grant execute on function public.verify_listing, public.flag_listing, public.add_flag_note
  to authenticated;
