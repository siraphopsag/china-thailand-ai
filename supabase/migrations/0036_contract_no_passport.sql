-- 0036 · The passport lines never sit in the shared contract (owner, 7 Dec 2026).
-- Before this, the contract page saved the worker's identity record (name, date of birth, nationality) and the passport's machine-
-- readable lines (passport number, birth date, expiry) into public.contracts, which the employer of the case can read, while the
-- screen said they are checked on the device only. From release 61 the page keeps them on the device that typed them and shares only
-- `id` = { name, nat, status, at }: the name and nationality the contract prints and the result of the check. This migration:
--   1. removes `record` and `mrz` from every contract already saved;
--   2. makes contract_save drop them from any save, so an older copy of the page cannot put them back.
-- Safe to run more than once.

update public.contracts set data = data - 'record' - 'mrz' where data ? 'record' or data ? 'mrz';

create or replace function public.contract_save(p_case uuid, p_patch jsonb, p_clear boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare c public.cases%rowtype; me text; v_old jsonb; s_old jsonb; s_new jsonb;
begin
  select * into c from public.cases where id = p_case;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  me := case when c.seeker_id = auth.uid() then 'worker' when c.employer_id = auth.uid() then 'employer' end;
  if me is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_clear then delete from public.contracts where case_id = p_case; return; end if;
  if jsonb_typeof(p_patch) is distinct from 'object' then raise exception 'bad_state' using errcode = 'P0001'; end if;
  -- the passport lines stay on the device that typed them (0036)
  p_patch := p_patch - 'record' - 'mrz';
  select data into v_old from public.contracts where case_id = p_case for update;
  v_old := coalesce(v_old, '{}'::jsonb) - 'record' - 'mrz';
  if p_patch ? 'sign' and jsonb_typeof(p_patch -> 'sign') = 'object' then
    s_old := coalesce(v_old -> 'sign', '{}'::jsonb); s_new := p_patch -> 'sign';
    -- someone else's signature cannot be put in or changed from here
    if (s_new -> 'worker') is not null and (s_new -> 'worker') is distinct from (s_old -> 'worker') and me <> 'worker' then raise exception 'not_allowed' using errcode = '42501'; end if;
    if (s_new -> 'employer') is not null and (s_new -> 'employer') is distinct from (s_old -> 'employer') and me <> 'employer' then raise exception 'not_allowed' using errcode = '42501'; end if;
    -- the same text and way of signing: keep the other side's signature that arrived meanwhile
    if s_old ->> 'hash' = s_new ->> 'hash' and s_old ->> 'mode' = s_new ->> 'mode' then
      p_patch := jsonb_set(p_patch, '{sign}', s_old || s_new);
    end if;
  end if;
  insert into public.contracts (case_id, data, updated_at, updated_by) values (p_case, v_old || p_patch, now(), auth.uid())
  on conflict (case_id) do update set data = excluded.data, updated_at = now(), updated_by = auth.uid();
end;
$$;
revoke all on function public.contract_save(uuid, jsonb, boolean) from public, anon;
grant execute on function public.contract_save(uuid, jsonb, boolean) to authenticated;
