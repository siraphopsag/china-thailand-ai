-- C.A.L.L. — a demo account plays the team on its own case for proof of progress too (found testing, 29 Nov 2026: the demo accounts
-- already take the team's steps on their own case, SQL 0022, but could not accept the proof they attached). Run once in Supabase →
-- SQL Editor AFTER 0033_case_evidence.sql. Safe to run again.
--
--  • A demo account that is the worker or the employer of a case may add, accept and delete proof on that case, like the team.
--  • What the employer may OPEN is unchanged: results, certificates, tickets and progress photos only (0033), demo or not.
--  • Ordinary accounts are unchanged.

create or replace function public.case_evidence_own_demo(p_case uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_demo_user() and exists (select 1 from public.cases c where c.id = p_case and (c.seeker_id = auth.uid() or c.employer_id = auth.uid()))
$$;
revoke all on function public.case_evidence_own_demo(uuid) from public, anon;
grant execute on function public.case_evidence_own_demo(uuid) to authenticated;

create or replace function public.case_evidence_add(p_case uuid, p_kind text, p_path text, p_mime text, p_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare c public.cases; v uuid;
begin
  select * into c from public.cases where id = p_case;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.seeker_id is distinct from auth.uid() and not public.is_admin() and not public.case_evidence_own_demo(p_case) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_path not like c.seeker_id::text || '/' || p_case::text || '/%' then raise exception 'bad_path' using errcode = '22023'; end if;
  if (select count(*) from public.case_evidence where case_id = p_case) >= 40 then raise exception 'too_many' using errcode = '54000'; end if;
  insert into public.case_evidence (case_id, kind, path, mime, note, by) values (p_case, p_kind, p_path, p_mime, coalesce(left(p_note, 200), ''), auth.uid()) returning id into v;
  return v;
end $$;

create or replace function public.case_evidence_decide(p_id uuid, p_ok boolean, p_reason text default '')
returns void language plpgsql security definer set search_path = public as $$
declare e public.case_evidence;
begin
  select * into e from public.case_evidence where id = p_id;
  if not found then return; end if;
  if not public.is_admin() and not public.case_evidence_own_demo(e.case_id) then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.case_evidence set status = case when p_ok then 'ok' else 'rejected' end, reason = case when p_ok then '' else coalesce(left(p_reason, 200), '') end, decided_at = now()
   where id = p_id;
end $$;

create or replace function public.case_evidence_delete(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare e public.case_evidence; c public.cases;
begin
  select * into e from public.case_evidence where id = p_id;
  if not found then return null; end if;
  select * into c from public.cases where id = e.case_id;
  if c.seeker_id is distinct from auth.uid() and not public.is_admin() and not public.case_evidence_own_demo(e.case_id) then raise exception 'not_allowed' using errcode = '42501'; end if;
  delete from public.case_evidence where id = p_id;
  return e.path;
end $$;

drop policy if exists "case evidence: add (worker of the case or team)" on storage.objects;
create policy "case evidence: add (worker of the case or team)" on storage.objects for insert to authenticated
  with check (bucket_id = 'case-evidence' and exists (select 1 from public.cases c where c.id::text = (storage.foldername(name))[2]
    and c.seeker_id::text = (storage.foldername(name))[1] and (c.seeker_id = auth.uid() or public.is_admin() or public.case_evidence_own_demo(c.id))));
drop policy if exists "case evidence: delete (worker or team)" on storage.objects;
create policy "case evidence: delete (worker or team)" on storage.objects for delete to authenticated
  using (bucket_id = 'case-evidence' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()
    or exists (select 1 from public.cases c where c.id::text = (storage.foldername(name))[2] and public.case_evidence_own_demo(c.id))));
