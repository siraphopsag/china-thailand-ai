-- C.A.L.L. — stars, warnings, appeals, cancelled posts, reported chat messages and the Thai ID card (owner, 29 Nov 2026: the purple
-- stars of the blueprint; "credit like the stars of a food-delivery app, given only by people who worked together"; chosen: stars
-- and warnings kept apart). Run once in Supabase → SQL Editor AFTER 0027_post_location.sql. Safe to run again.
--
--  • Stars stay the reviews of 0014 / 0018 (one per case, only the two people of that case). New: a review is shown only once the
--    other side of the same case has reviewed too, or 14 days after it was given — so neither side rates in fear of the other's
--    answer. The website shows an average only from 3 reviews on ("new" before that) and always shows how many there are.
--  • Warnings are separate from stars: a match ended by the 3-strike rule (0017), a post cancelled for that, a post removed by the
--    team, a chat message the team confirms as illegal. 3 warnings in 180 days, or an average under 2.5 from 3 reviews on, or an
--    appeal, put the account on the team's list. Nothing is decided automatically: the team looks and may suspend (PDPA s.37(4),
--    PIPL art. 24: a person decides; the account holder can explain first through an appeal).
--  • A post on which one employer's chat violations ended 3 matches is now cancelled (hidden for good), not only held. The team can
--    bring it back with "no problem" (moderate_post 'dismiss').
--  • Reported chat messages: the person who reports copies the message to the team (the team cannot read chats otherwise, 0014).
--  • Thai ID card: only the last 4 digits (after the website checked all 13 and the check digit) and whether the card photo passed
--    the on-device check. Neither the full number nor the photo ever leaves the device.

-- ───────────── reviews shown when both sides have reviewed, or after 14 days ─────────────
create or replace function public.employer_reviews_of(p_employer uuid)
returns table (stars int, good text[], bad text[], at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.stars, r.good, r.bad, r.at from public.employer_reviews r
  where r.employer_id = p_employer
    and (exists (select 1 from public.worker_reviews w where w.case_id = r.case_id) or r.at <= now() - interval '14 days')
  order by r.at desc limit 200;
$$;
revoke all on function public.employer_reviews_of(uuid) from public, anon;
grant execute on function public.employer_reviews_of(uuid) to authenticated;

create or replace function public.worker_reviews_of(p_seeker uuid)
returns table (stars int, good text[], bad text[], at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.stars, r.good, r.bad, r.at from public.worker_reviews r
  where r.seeker_id = p_seeker
    and (exists (select 1 from public.employer_reviews e where e.case_id = r.case_id) or r.at <= now() - interval '14 days')
    and (p_seeker = auth.uid() or public.is_admin()
         or exists (select 1 from public.acceptances a join public.posts p on p.id = a.post_id where a.seeker_id = p_seeker and p.employer_id = auth.uid()))
  order by r.at desc limit 200;
$$;
revoke all on function public.worker_reviews_of(uuid) from public, anon;
grant execute on function public.worker_reviews_of(uuid) to authenticated;

-- ───────────── warnings ─────────────
create table if not exists public.account_warnings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('chat_contact', 'post_cancelled', 'post_removed', 'chat_illegal')),
  ref uuid,
  at timestamptz not null default now()
);
create index if not exists account_warnings_user on public.account_warnings (user_id, at desc);
alter table public.account_warnings enable row level security;
revoke all on public.account_warnings from anon, authenticated;
grant select on public.account_warnings to authenticated;
drop policy if exists "my warnings, and the team" on public.account_warnings;
create policy "my warnings, and the team" on public.account_warnings for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- a match ended by the 3-strike rule: a warning for the side that caused it
create or replace function public.warn_on_ended()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare who uuid;
begin
  if old.ended_for is null and new.ended_for = 'contact' then
    who := case when new.ended_by = 'seeker' then new.seeker_id else (select p.employer_id from public.posts p where p.id = new.post_id) end;
    if who is not null then insert into public.account_warnings (user_id, kind, ref) values (who, 'chat_contact', new.id); end if;
  end if;
  return null;
end;
$$;
drop trigger if exists acceptances_warn_on_ended on public.acceptances;
create trigger acceptances_warn_on_ended after update on public.acceptances for each row execute function public.warn_on_ended();

-- ───────────── a post is cancelled after 3 ended matches (it was only held) ─────────────
alter table public.posts add column if not exists cancelled_at timestamptz;

create or replace function public.after_chat_strike()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare a public.acceptances%rowtype; n int; emp uuid;
begin
  if not new.masked then return null; end if;
  select count(*) into n from public.chat_messages where acceptance_id = new.acceptance_id and side = new.side and masked;
  if n <> 3 then return null; end if;
  select * into a from public.acceptances where id = new.acceptance_id for update;
  if not found or a.ended_for is not null or a.status not in ('accepted', 'confirmed') then return null; end if;
  if exists (select 1 from public.cases c where c.acceptance_id = a.id and (c.steps ? 'submitted' or c.steps ? 'accepted')) then return null; end if;
  delete from public.cases where acceptance_id = a.id; -- opened, but nobody has started it
  perform set_config('call.ending', 'on', true);
  update public.acceptances set status = 'rejected', decided_at = now(), ended_for = 'contact', ended_by = new.side where id = a.id;
  perform set_config('call.ending', 'off', true);
  perform public.promote_reserved(a.post_id);
  if new.side = 'employer' and (select count(*) from public.acceptances where post_id = a.post_id and ended_for = 'contact' and ended_by = 'employer') >= 3 then
    select employer_id into emp from public.posts where id = a.post_id;
    perform set_config('call.moderating', 'on', true);
    update public.posts set hidden = true, held = false, cancelled_at = now() where id = a.post_id and cancelled_at is null;
    get diagnostics n = row_count; -- read before PERFORM, which resets FOUND
    perform set_config('call.moderating', 'off', true);
    if n > 0 and emp is not null then insert into public.account_warnings (user_id, kind, ref) values (emp, 'post_cancelled', a.post_id); end if;
  end if;
  return null;
end;
$$;

-- the team's decision on a post (as in 0012) — a removed post leaves a warning; "no problem" also brings back a cancelled post
create or replace function public.moderate_post(p_post uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare emp uuid;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select employer_id into emp from public.posts where id = p_post for update;
  if not found then raise exception 'bad_state' using errcode = 'P0001'; end if;
  if p_action = 'dismiss' then
    update public.reports set status = 'dismissed' where post_id = p_post and status = 'open';
    perform set_config('call.moderating', 'on', true);
    update public.posts set hidden = false, held = false, cancelled_at = null where id = p_post;
    perform set_config('call.moderating', 'off', true);
  elsif p_action = 'remove' then
    if exists (select 1 from public.cases where post_id = p_post and steps ? 'accepted' and not (steps ? 'arrived')) then
      raise exception 'case_started' using errcode = 'P0001';
    end if;
    if emp is not null then insert into public.account_warnings (user_id, kind, ref) values (emp, 'post_removed', p_post); end if;
    delete from public.posts where id = p_post; -- its reports go with it
  elsif p_action = 'suspend' then
    if emp is null then raise exception 'bad_state' using errcode = 'P0001'; end if; -- sample posts have no employer
    update public.reports set status = 'upheld' where status = 'open' and post_id in (select id from public.posts where employer_id = emp);
    update public.profiles set suspended = true where id = emp;
    perform set_config('call.moderating', 'on', true);
    update public.posts set hidden = true where employer_id = emp;
    perform set_config('call.moderating', 'off', true);
  else
    raise exception 'bad_state' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.moderate_post(uuid, text) from public, anon;
grant execute on function public.moderate_post(uuid, text) to authenticated;

-- ───────────── appeals: the person explains to the team ─────────────
create table if not exists public.standing_appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 10 and 500),
  status text not null default 'open' check (status in ('open', 'seen')),
  at timestamptz not null default now()
);
alter table public.standing_appeals enable row level security;
revoke all on public.standing_appeals from anon, authenticated;
grant select on public.standing_appeals to authenticated;
drop policy if exists "my appeals, and the team" on public.standing_appeals;
create policy "my appeals, and the team" on public.standing_appeals for select to authenticated using (user_id = auth.uid() or public.is_admin());

create or replace function public.standing_appeal(p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not public.no_contact(p_body) then raise exception 'contact' using errcode = 'P0001'; end if;
  if (select count(*) from public.standing_appeals where user_id = auth.uid() and status = 'open') >= 3 then raise exception 'too_many' using errcode = 'P0001'; end if;
  insert into public.standing_appeals (user_id, body) values (auth.uid(), btrim(p_body));
end;
$$;
revoke all on function public.standing_appeal(text) from public, anon;
grant execute on function public.standing_appeal(text) to authenticated;

-- ───────────── chat messages reported to the team ─────────────
create table if not exists public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  acceptance_id uuid not null references public.acceptances (id) on delete cascade,
  message_id uuid not null references public.chat_messages (id) on delete cascade,
  reporter uuid not null references auth.users (id) on delete cascade,
  sender uuid not null references auth.users (id) on delete cascade,
  body text not null,
  kinds text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'dismissed', 'upheld')),
  at timestamptz not null default now(),
  unique (message_id, reporter)
);
alter table public.chat_reports enable row level security;
revoke all on public.chat_reports from anon, authenticated;
grant select on public.chat_reports to authenticated;
drop policy if exists "the team reads chat reports" on public.chat_reports;
create policy "the team reads chat reports" on public.chat_reports for select to authenticated using (public.is_admin() or reporter = auth.uid());

-- the person reporting must be one of the two sides, and the message must be the other side's
create or replace function public.chat_report(p_msg uuid, p_kinds text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare m public.chat_messages%rowtype;
begin
  select * into m from public.chat_messages where id = p_msg;
  if not found or public.chat_side(m.acceptance_id) is null or m.sender = auth.uid() then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into public.chat_reports (acceptance_id, message_id, reporter, sender, body, kinds)
  values (m.acceptance_id, m.id, auth.uid(), m.sender, m.body,
          coalesce((select array_agg(k) from unnest(coalesce(p_kinds, '{}')) k where k in ('passport', 'fee', 'confine', 'scam', 'threat', 'other')), '{}'))
  on conflict (message_id, reporter) do nothing;
end;
$$;
revoke all on function public.chat_report(uuid, text[]) from public, anon;
grant execute on function public.chat_report(uuid, text[]) to authenticated;

-- the team's decision: 'upheld' leaves a warning on the sender
create or replace function public.chat_report_decide(p_id uuid, p_upheld boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare r public.chat_reports%rowtype;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select * into r from public.chat_reports where id = p_id for update;
  if not found or r.status <> 'open' then raise exception 'bad_state' using errcode = 'P0001'; end if;
  update public.chat_reports set status = case when p_upheld then 'upheld' else 'dismissed' end where id = p_id;
  if p_upheld then insert into public.account_warnings (user_id, kind, ref) values (r.sender, 'chat_illegal', r.message_id); end if;
end;
$$;
revoke all on function public.chat_report_decide(uuid, boolean) from public, anon;
grant execute on function public.chat_report_decide(uuid, boolean) to authenticated;

-- ───────────── the team's list of accounts to look at ─────────────
create or replace function public.accounts_to_check()
returns table (user_id uuid, name text, user_type text, warnings int, e_avg numeric, e_n int, w_avg numeric, w_n int, appeals int, suspended boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
  with s as (
    select p.id, p.full_name, p.user_type, coalesce(p.suspended, false) as susp,
      (select count(*)::int from public.account_warnings w where w.user_id = p.id and w.at > now() - interval '180 days') as warn,
      (select round(avg(e.stars)::numeric, 1) from public.employer_reviews e where e.employer_id = p.id) as ea,
      (select count(*)::int from public.employer_reviews e where e.employer_id = p.id) as en,
      (select round(avg(r.stars)::numeric, 1) from public.worker_reviews r where r.seeker_id = p.id) as wa,
      (select count(*)::int from public.worker_reviews r where r.seeker_id = p.id) as wn,
      (select count(*)::int from public.standing_appeals a where a.user_id = p.id and a.status = 'open') as ap
    from public.profiles p)
  select s.id, s.full_name, s.user_type, s.warn, s.ea, s.en, s.wa, s.wn, s.ap, s.susp from s
  where s.warn >= 3 or (s.en >= 3 and s.ea < 2.5) or (s.wn >= 3 and s.wa < 2.5) or s.ap > 0
  order by s.ap desc, s.warn desc limit 200;
end;
$$;
revoke all on function public.accounts_to_check() from public, anon;
grant execute on function public.accounts_to_check() to authenticated;

-- the team: mark an appeal as read; suspend or restore an account (a suspended employer cannot post, as in 0005; a suspended job
-- seeker cannot pin or apply)
create or replace function public.standing_decide(p_user uuid, p_suspend boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.standing_appeals set status = 'seen' where user_id = p_user and status = 'open';
  if p_suspend is not null then
    update public.profiles set suspended = p_suspend where id = p_user;
    perform set_config('call.moderating', 'on', true);
    if p_suspend then update public.posts set hidden = true where employer_id = p_user; end if;
    perform set_config('call.moderating', 'off', true);
  end if;
end;
$$;
revoke all on function public.standing_decide(uuid, boolean) from public, anon;
grant execute on function public.standing_decide(uuid, boolean) to authenticated;

create or replace function public.no_suspended_seeker()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select suspended from public.profiles where id = auth.uid()), false) then raise exception 'suspended' using errcode = 'P0001'; end if;
  return new;
end;
$$;
drop trigger if exists pins_no_suspended on public.pins;
create trigger pins_no_suspended before insert on public.pins for each row execute function public.no_suspended_seeker();
drop trigger if exists acceptances_no_suspended on public.acceptances;
create trigger acceptances_no_suspended before insert on public.acceptances for each row execute function public.no_suspended_seeker();

-- ───────────── Thai ID card: the last 4 digits and the on-device photo check only ─────────────
alter table public.profiles add column if not exists thai_id4 text check (thai_id4 ~ '^[0-9]{4}$');
alter table public.profiles add column if not exists thai_id_photo_ok boolean not null default false;
alter table public.profiles add column if not exists thai_id_at timestamptz;
grant update (thai_id4, thai_id_photo_ok, thai_id_at) on public.profiles to authenticated;
