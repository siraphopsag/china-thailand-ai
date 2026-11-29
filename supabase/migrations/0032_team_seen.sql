-- C.A.L.L. — "Seen" on the team's to-do list is shared by the whole team (owner, 29 Nov 2026: "do everything you can"; until now a
-- check-in alert marked seen was hidden on that one device only). Run once in Supabase → SQL Editor AFTER 0031_id_review.sql.
-- Safe to run again.
--
--  • One row per alert someone on the team has seen (case id, kind, day — no names, no personal data), who and when.
--  • Only administrators can read or add rows; nobody can change or remove one (it is a record of what the team looked at).
--  • Without this table the website keeps working: "Seen" then stays on the device, as before.

create table if not exists public.team_seen (
  key text primary key check (char_length(key) between 3 and 200),
  by uuid not null default auth.uid() references auth.users (id) on delete set null,
  at timestamptz not null default now()
);
alter table public.team_seen alter column by drop not null;
alter table public.team_seen enable row level security;

drop policy if exists "the team reads what was seen" on public.team_seen;
create policy "the team reads what was seen" on public.team_seen for select to authenticated using (public.is_admin());
drop policy if exists "the team marks seen" on public.team_seen;
create policy "the team marks seen" on public.team_seen for insert to authenticated with check (public.is_admin() and by = auth.uid());

revoke all on public.team_seen from anon;
revoke update, delete on public.team_seen from authenticated;
grant select, insert on public.team_seen to authenticated;
