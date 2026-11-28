-- C.A.L.L. — the exact place of work on a map (owner, 28 Nov 2026: "connect to Google Maps or maps"; the exact pin only after
-- matching). Run once in Supabase → SQL Editor AFTER 0026_contact_share.sql. Safe to run again.
--
--  • The employer may set one pin per post (latitude and longitude, standard GPS). Everyone else sees only the province and the
--    area the post names (posts.extras.area, 0024) until they are matched: a private employer's home is not shown to strangers.
--  • Who can read the pin, through post_location(): the post's employer, a job seeker whose application to that post is open
--    (accepted, confirmed or sent on — the same matches whose chat is open), and the C.A.L.L. team.
--  • The table itself: the employer manages the pin of its own posts; the team can read; nobody else can read it directly.

create table if not exists public.post_locations (
  post_id uuid primary key references public.posts (id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  updated_at timestamptz not null default now(),
  check (not (lat = 0 and lng = 0))
);
alter table public.post_locations enable row level security;
revoke all on public.post_locations from anon, authenticated;
grant select, insert, update, delete on public.post_locations to authenticated;

drop policy if exists "the employer manages the pin of its post" on public.post_locations;
create policy "the employer manages the pin of its post" on public.post_locations for all to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.employer_id = auth.uid()))
  with check (exists (select 1 from public.posts p where p.id = post_id and p.employer_id = auth.uid()));
drop policy if exists "the team reads pins" on public.post_locations;
create policy "the team reads pins" on public.post_locations for select to authenticated using (public.is_admin());

-- the pin of a post for the people allowed to see it; null for everyone else (and when there is no pin)
create or replace function public.post_location(p_post uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when auth.uid() is not null and (
      exists (select 1 from public.posts p where p.id = p_post and p.employer_id = auth.uid())
      or public.is_admin()
      or exists (select 1 from public.acceptances a where a.post_id = p_post and a.seeker_id = auth.uid() and a.status in ('accepted', 'confirmed', 'forwarded')))
    then (select jsonb_build_object('lat', l.lat, 'lng', l.lng) from public.post_locations l where l.post_id = p_post)
  end;
$$;
revoke all on function public.post_location(uuid) from public, anon;
grant execute on function public.post_location(uuid) to authenticated;
