-- Submissions wait for an owner's approval. Existing listings and imports are already public.
alter table public.listings
  add column status text not null default 'approved' check (status in ('pending', 'approved', 'rejected'));
alter table public.listings alter column status set default 'pending';
create index listings_pending_idx on public.listings (created_at) where status = 'pending';
grant select (status) on public.listings to anon, authenticated;

alter policy "Listings are public" on public.listings
  using (status = 'approved' and (external_id is null or imported_at is not null));
alter policy "Signed-in neighbors can submit" on public.listings
  with check (submitted_by = (select auth.uid()) and status = 'pending');

create or replace view public.active_listings with (security_invoker = true) as
  select id, type, title, category, neighborhood, address, transit_note, cost, schedule_text,
    hours, event_date, event_end, what_to_know, tags, source_url, last_verified_at, flag_count, created_at,
    eligibility, source_type, phone, city, second_source_url
  from public.listings
  where (type = 'resource' or coalesce(event_end, event_date) >= now())
    and status = 'approved'
    and (external_id is null or imported_at is not null);

-- Add owner emails by hand; they are not stored in the repository.
create table private.owners (email text primary key check (email = lower(email)));

create function private.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join private.owners o on o.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

create function private.require_owner()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_owner() then
    raise exception 'Only an owner can do that' using errcode = '42501';
  end if;
end $$;

-- The username is the only thing about a person that others can see.
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);
create unique index profiles_username_idx on public.profiles (lower(username));

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index comments_listing_idx on public.comments (listing_id, created_at desc);
create index comments_user_idx on public.comments (user_id, created_at desc);

create table public.comment_reports (
  comment_id uuid not null references public.comments (id) on delete cascade,
  reporter uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, reporter)
);

-- Browsers reach these tables only through the functions below.
alter table public.profiles enable row level security;
alter table public.comments enable row level security;
alter table public.comment_reports enable row level security;
revoke all on public.profiles, public.comments, public.comment_reports from anon, authenticated;
grant all on public.profiles, public.comments, public.comment_reports to service_role;

create function public.my_account()
returns table (username text, is_owner boolean)
language sql stable security definer set search_path = '' as $$
  select (select p.username from public.profiles p where p.user_id = auth.uid()), private.is_owner();
$$;

create function public.set_username(p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_name text := trim(p_username);
begin
  if v_name is null or v_name !~ '^[A-Za-z0-9_]{3,20}$' then
    raise exception 'Use 3 to 20 letters, numbers or underscores.' using errcode = 'P0001';
  end if;
  if not private.is_owner()
    and lower(v_name) ~ '^(admin|administrator|moderator|mod|owner|official|staff|support)$|neighborhood_?pulse' then
    raise exception 'That username is reserved. Try another.' using errcode = 'P0001';
  end if;
  insert into public.profiles as p (user_id, username) values (auth.uid(), v_name)
    on conflict (user_id) do update set username = excluded.username;
  return v_name;
exception when unique_violation then
  raise exception 'That username is taken. Try another.' using errcode = 'P0001';
end $$;

create function public.my_submissions()
returns table (id uuid, title text, status text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.id, l.title, l.status, l.created_at from public.listings l
  where l.submitted_by = auth.uid() order by l.created_at desc limit 20;
$$;

create function public.listing_comments(p_listing uuid)
returns table (id uuid, username text, body text, created_at timestamptz, mine boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, p.username, c.body, c.created_at, c.user_id is not distinct from auth.uid()
  from public.comments c
  join public.profiles p on p.user_id = c.user_id
  join public.listings l on l.id = c.listing_id
  where c.listing_id = p_listing and l.status = 'approved'
  order by c.created_at desc limit 100;
$$;

create function public.add_comment(p_listing uuid, p_body text)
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
  -- Serializes one person's comments so parallel requests can't pass the limit.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  if (select count(*) from public.comments where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'You have posted a lot this hour. Please try again later.' using errcode = 'P0001';
  end if;
  insert into public.comments (listing_id, user_id, body) values (p_listing, auth.uid(), trim(p_body));
end $$;

create function public.delete_comment(p_comment uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.comments where id = p_comment and (user_id = auth.uid() or private.is_owner());
  if not found then raise exception 'You can only delete your own comments' using errcode = '42501'; end if;
end $$;

create function public.report_comment(p_comment uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.comment_reports (comment_id, reporter) values (p_comment, auth.uid()) on conflict do nothing;
$$;

create function public.pending_listings()
returns setof public.listings language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner();
  return query select * from public.listings where status = 'pending' order by created_at;
end $$;

create function public.review_listing(p_listing uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  update public.listings
    set status = case when p_approve then 'approved' else 'rejected' end,
        last_verified_at = case when p_approve then now() else last_verified_at end
    where id = p_listing and status = 'pending';
  if not found then raise exception 'That listing was already reviewed.' using errcode = 'P0001'; end if;
end $$;

create function public.reported_comments()
returns table (id uuid, username text, body text, created_at timestamptz, listing_title text, reports bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner();
  return query
    select c.id, p.username, c.body, c.created_at, l.title, count(*)
    from public.comment_reports r
    join public.comments c on c.id = r.comment_id
    join public.profiles p on p.user_id = c.user_id
    join public.listings l on l.id = c.listing_id
    group by c.id, p.username, l.title order by count(*) desc, c.created_at;
end $$;

create function public.dismiss_reports(p_comment uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  delete from public.comment_reports where comment_id = p_comment;
end $$;

revoke execute on function private.is_owner, private.require_owner from public;
revoke execute on function public.my_account, public.set_username, public.my_submissions, public.listing_comments,
  public.add_comment, public.delete_comment, public.report_comment, public.pending_listings,
  public.review_listing, public.reported_comments, public.dismiss_reports from public, anon, authenticated;
grant execute on function public.my_account, public.set_username, public.my_submissions, public.listing_comments,
  public.add_comment, public.delete_comment, public.report_comment, public.pending_listings,
  public.review_listing, public.reported_comments, public.dismiss_reports to authenticated;
grant execute on function public.listing_comments to anon;
