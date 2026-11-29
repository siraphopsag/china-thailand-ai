-- C.A.L.L. — suspending and restoring an account, fixed after a test with two demo accounts (29 Nov 2026). Run once in Supabase →
-- SQL Editor AFTER 0029_false_reports.sql. Safe to run again.
--
--  • A suspended account stays on the team's list (it dropped off as soon as its explanation was marked read, so nobody could
--    restore it). The list now also shows accounts suspended by the older post moderation (0005).
--  • Restoring an employer shows again the posts that the suspension hid — but not a post held for review (0012), cancelled for chat
--    violations (0028) or reported by 3 people with the reports still open (0005): those stay with the team as before.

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
  where s.susp or s.warn >= 3 or (s.en >= 3 and s.ea < 2.5) or (s.wn >= 3 and s.wa < 2.5) or s.ap > 0
  order by s.ap desc, s.susp desc, s.warn desc limit 200;
end;
$$;
revoke all on function public.accounts_to_check() from public, anon;
grant execute on function public.accounts_to_check() to authenticated;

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
    if p_suspend then
      update public.posts set hidden = true where employer_id = p_user;
    else
      update public.posts po set hidden = false
      where po.employer_id = p_user and po.hidden
        and not coalesce(po.held, false) and po.cancelled_at is null
        and (select count(distinct r.reporter_id) from public.reports r where r.post_id = po.id and r.status = 'open') < 3;
    end if;
    perform set_config('call.moderating', 'off', true);
  end if;
end;
$$;
revoke all on function public.standing_decide(uuid, boolean) from public, anon;
grant execute on function public.standing_decide(uuid, boolean) to authenticated;
