-- C.A.L.L. — proof of progress on a case (owner, 29 Nov 2026: "training certificates or photos of the progress, so the employer
-- can see, and the worker can follow too"). Run once in Supabase → SQL Editor AFTER 0032_team_seen.sql. Safe to run again.
--
--  • The worker or the team attaches a photo or PDF to a step of the case: passport, health check, contract (documents); language or
--    skill test result (tests); training certificate (training); work permit, visa (permit); ticket (departure); or a photo of the
--    progress. The website shrinks photos and removes where they were taken before upload.
--  • Files go to a private bucket, case-evidence, in the worker's folder: <worker>/<case>/<file>. Opened through short-lived links.
--  • Who sees what: the worker and the team see every file. The employer of the case sees every row (kind, date, checked or not)
--    but opens only the files meant for them: test results, training certificates, tickets and progress photos. Passport, health
--    check, contract, work permit and visa stay private: the employer sees "checked by the team" only.
--  • The team marks each one checked or not (with a reason). The worker and the team can delete a file at any time; deleting the
--    account deletes the files (the website empties the folder first) and the rows (cascade).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('case-evidence', 'case-evidence', false, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png', 'application/pdf'];

create table if not exists public.case_evidence (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  kind text not null check (kind in ('passport', 'health', 'contract', 'language', 'skill', 'training', 'workPermit', 'visa', 'ticket', 'photo')),
  path text not null unique check (char_length(path) <= 200),
  mime text not null check (mime in ('image/webp', 'image/jpeg', 'image/png', 'application/pdf')),
  note text not null default '' check (char_length(note) <= 200 and public.no_contact(note)),
  -- the employer may open the file (results, certificates, tickets, progress photos); never identity, health or permit papers
  shared boolean generated always as (kind in ('language', 'skill', 'training', 'ticket', 'photo')) stored,
  by uuid references auth.users (id) on delete set null,
  at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'ok', 'rejected')),
  reason text not null default '' check (char_length(reason) <= 200),
  decided_at timestamptz
);
create index if not exists case_evidence_case on public.case_evidence (case_id, at desc);
create index if not exists case_evidence_pending on public.case_evidence (status) where status = 'pending';
alter table public.case_evidence enable row level security;

-- the worker, the employer and the team of the case read the rows (the employer opens only shared files: see storage below)
drop policy if exists "the case reads its evidence" on public.case_evidence;
create policy "the case reads its evidence" on public.case_evidence for select to authenticated
  using (exists (select 1 from public.cases c where c.id = case_id and (c.seeker_id = auth.uid() or c.employer_id = auth.uid() or public.is_admin())));
revoke all on public.case_evidence from anon;
revoke insert, update, delete on public.case_evidence from authenticated; -- only through the functions below
grant select on public.case_evidence to authenticated;

/** add a row for a file already uploaded to <worker>/<case>/…: the worker of the case or the team */
create or replace function public.case_evidence_add(p_case uuid, p_kind text, p_path text, p_mime text, p_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare c public.cases; v uuid;
begin
  select * into c from public.cases where id = p_case;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.seeker_id is distinct from auth.uid() and not public.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_path not like c.seeker_id::text || '/' || p_case::text || '/%' then raise exception 'bad_path' using errcode = '22023'; end if;
  if (select count(*) from public.case_evidence where case_id = p_case) >= 40 then raise exception 'too_many' using errcode = '54000'; end if;
  insert into public.case_evidence (case_id, kind, path, mime, note, by) values (p_case, p_kind, p_path, p_mime, coalesce(left(p_note, 200), ''), auth.uid()) returning id into v;
  return v;
end $$;

/** the team: checked or not (with a reason) */
create or replace function public.case_evidence_decide(p_id uuid, p_ok boolean, p_reason text default '')
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.case_evidence set status = case when p_ok then 'ok' else 'rejected' end, reason = case when p_ok then '' else coalesce(left(p_reason, 200), '') end, decided_at = now()
   where id = p_id;
end $$;

/** delete a row (the website removes the file first): the worker of the case or the team */
create or replace function public.case_evidence_delete(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare e public.case_evidence; c public.cases;
begin
  select * into e from public.case_evidence where id = p_id;
  if not found then return null; end if;
  select * into c from public.cases where id = e.case_id;
  if c.seeker_id is distinct from auth.uid() and not public.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  delete from public.case_evidence where id = p_id;
  return e.path;
end $$;
revoke all on function public.case_evidence_add(uuid, text, text, text, text), public.case_evidence_decide(uuid, boolean, text), public.case_evidence_delete(uuid) from public, anon;
grant execute on function public.case_evidence_add(uuid, text, text, text, text), public.case_evidence_decide(uuid, boolean, text), public.case_evidence_delete(uuid) to authenticated;

-- storage: the worker writes into their own folder <worker>/<case>/…, the team into any; reading follows the table above
drop policy if exists "case evidence: add (worker of the case or team)" on storage.objects;
create policy "case evidence: add (worker of the case or team)" on storage.objects for insert to authenticated
  with check (bucket_id = 'case-evidence' and exists (select 1 from public.cases c where c.id::text = (storage.foldername(name))[2]
    and c.seeker_id::text = (storage.foldername(name))[1] and (c.seeker_id = auth.uid() or public.is_admin())));
drop policy if exists "case evidence: read (worker, team, or employer for shared files)" on storage.objects;
create policy "case evidence: read (worker, team, or employer for shared files)" on storage.objects for select to authenticated
  using (bucket_id = 'case-evidence' and (
    (storage.foldername(name))[1] = auth.uid()::text or public.is_admin()
    or exists (select 1 from public.case_evidence e join public.cases c on c.id = e.case_id where e.path = name and e.shared and c.employer_id = auth.uid())));
drop policy if exists "case evidence: delete (worker or team)" on storage.objects;
create policy "case evidence: delete (worker or team)" on storage.objects for delete to authenticated
  using (bucket_id = 'case-evidence' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
