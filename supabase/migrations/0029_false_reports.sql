-- C.A.L.L. — reports made on purpose to harm someone (blueprint, end system: "false report / harassment"; 29 Nov 2026 it had a low
-- credibility score and a team check, but no consequence). Run once in Supabase → SQL Editor AFTER 0028_standing.sql. Safe to run again.
--
--  • A person on the team can mark one report as made on purpose to harm (a post report, a reported chat message, or a complaint
--    filed through C.A.L.L.). That gives the reporter one warning ('false_report'), counted with the other warnings of 0028
--    (3 in 180 days put the account on the team's list; nothing is suspended automatically; the person can explain through an appeal).
--  • Only on purpose: a report that is simply not proven, or lacks evidence, is dismissed as before and costs nothing — real victims
--    must never be afraid to report (the website says so next to the button).
--  • Each report can give at most one such warning.

-- warnings: the new kind, and a text reference for things that are not rows (a complaint lives inside the worker's aftercare)
alter table public.account_warnings drop constraint if exists account_warnings_kind_check;
alter table public.account_warnings add constraint account_warnings_kind_check
  check (kind in ('chat_contact', 'post_cancelled', 'post_removed', 'chat_illegal', 'false_report'));
alter table public.account_warnings add column if not exists ref_key text check (ref_key is null or char_length(ref_key) <= 120);
create unique index if not exists account_warnings_false_once on public.account_warnings (ref_key) where kind = 'false_report';

-- reports and reported chat messages: a new outcome, 'false' (made on purpose to harm)
alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports add constraint reports_status_check check (status in ('open', 'dismissed', 'upheld', 'false'));
alter table public.chat_reports drop constraint if exists chat_reports_status_check;
alter table public.chat_reports add constraint chat_reports_status_check check (status in ('open', 'dismissed', 'upheld', 'false'));

-- the team marks one report as made on purpose to harm: p_kind 'post' (reports.id), 'chat' (chat_reports.id) or
-- 'complaint' (the complaint's id inside the aftercare of p_user)
create or replace function public.report_false(p_kind text, p_id text, p_user uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare who uuid; k text;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_id is null or char_length(p_id) not between 1 and 100 then raise exception 'bad_state' using errcode = 'P0001'; end if;
  k := p_kind || ':' || p_id;
  if exists (select 1 from public.account_warnings where kind = 'false_report' and ref_key = k) then raise exception 'bad_state' using errcode = 'P0001'; end if;
  if p_kind = 'post' then
    update public.reports set status = 'false' where id::text = p_id and status in ('open', 'dismissed') returning reporter_id into who;
  elsif p_kind = 'chat' then
    update public.chat_reports set status = 'false' where id::text = p_id and status in ('open', 'dismissed') returning reporter into who;
  elsif p_kind = 'complaint' then
    if p_user is not null and exists (
      select 1 from public.aftercare a, jsonb_array_elements(case when jsonb_typeof(a.data -> 'complaints') = 'array' then a.data -> 'complaints' else '[]'::jsonb end) c
      where a.seeker_id = p_user and c ->> 'id' = p_id
    ) then who := p_user; end if;
  else
    raise exception 'bad_state' using errcode = 'P0001';
  end if;
  if who is null then raise exception 'bad_state' using errcode = 'P0001'; end if;
  insert into public.account_warnings (user_id, kind, ref_key) values (who, 'false_report', k);
end;
$$;
revoke all on function public.report_false(text, text, uuid) from public, anon;
grant execute on function public.report_false(text, text, uuid) to authenticated;
