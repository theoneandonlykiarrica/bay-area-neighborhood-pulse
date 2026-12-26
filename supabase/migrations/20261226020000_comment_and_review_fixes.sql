-- Hidden listings hide their comments too.
create or replace function public.listing_comments(p_listing uuid)
returns table (id uuid, username text, body text, created_at timestamptz, mine boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, p.username, c.body, c.created_at, c.user_id is not distinct from auth.uid()
  from public.comments c
  join public.profiles p on p.user_id = c.user_id
  join public.listings l on l.id = c.listing_id
  where c.listing_id = p_listing and l.status = 'approved'
    and (l.external_id is null or l.imported_at is not null)
  order by c.created_at desc limit 100;
$$;

-- The hourly limit counts posts, so deleting one doesn't free a slot.
create or replace function public.add_comment(p_listing uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where user_id = auth.uid()) then
    raise exception 'Choose a username first.' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.listings
    where id = p_listing and status = 'approved' and (external_id is null or imported_at is not null)
  ) then
    raise exception 'That listing is no longer available.' using errcode = 'P0001';
  end if;
  if not public.consume_ai_quota('comment:' || auth.uid(), 10) then
    raise exception 'You have posted a lot this hour. Please try again later.' using errcode = 'P0001';
  end if;
  insert into public.comments (listing_id, user_id, body) values (p_listing, auth.uid(), trim(p_body));
end $$;

create or replace function public.review_listing(p_listing uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  if p_approve and exists (
    select 1 from public.listings where id = p_listing and type = 'event' and coalesce(event_end, event_date) < now()
  ) then
    raise exception 'That event is already over, so it can''t be published.' using errcode = 'P0001';
  end if;
  update public.listings
    set status = case when p_approve then 'approved' else 'rejected' end,
        last_verified_at = case when p_approve then now() else last_verified_at end
    where id = p_listing and status = 'pending';
  if not found then raise exception 'That listing was already reviewed.' using errcode = 'P0001'; end if;
end $$;
