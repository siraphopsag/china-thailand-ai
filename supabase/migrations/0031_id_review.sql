-- C.A.L.L. — a person on the team checks the Thai ID card photo (owner, 29 Nov 2026: "finish what is left"; the blueprint asked for
-- a photo of the card, checked). Run once in Supabase → SQL Editor AFTER 0030_suspend_restore.sql. Safe to run again.
--
--  • Optional: after the on-device check (0028), the person may send the front of the card. It goes to a private bucket, id-review,
--    in their own folder; only they and the team can open it (short-lived links). They may cover all but the last 4 digits.
--  • The team marks it passed or not passed; the website then deletes the photo at once. A photo nobody decided on is deleted by the
--    team page after 30 days. Only the result is kept (profiles.thai_id_review): the photo itself is never kept longer.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('id-review', 'id-review', false, 1572864, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1572864, allowed_mime_types = array['image/webp', 'image/jpeg'];

drop policy if exists "id review: read mine (or the team)" on storage.objects;
create policy "id review: read mine (or the team)" on storage.objects for select to authenticated
  using (bucket_id = 'id-review' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "id review: add to my folder" on storage.objects;
create policy "id review: add to my folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'id-review' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "id review: replace in my folder" on storage.objects;
create policy "id review: replace in my folder" on storage.objects for update to authenticated
  using (bucket_id = 'id-review' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'id-review' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "id review: remove mine (or the team)" on storage.objects;
create policy "id review: remove mine (or the team)" on storage.objects for delete to authenticated
  using (bucket_id = 'id-review' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- the result only: pending (sent), approved, rejected; set through the functions below, never by an update from the website
alter table public.profiles add column if not exists thai_id_review text check (thai_id_review in ('pending', 'approved', 'rejected'));
alter table public.profiles add column if not exists thai_id_review_at timestamptz;

-- the person: "I sent my card photo" (needs the last 4 digits saved first, 0028)
create or replace function public.thai_id_review_request()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and thai_id4 is not null) then raise exception 'bad_state' using errcode = 'P0001'; end if;
  update public.profiles set thai_id_review = 'pending', thai_id_review_at = now() where id = auth.uid();
end;
$$;
revoke all on function public.thai_id_review_request() from public, anon;
grant execute on function public.thai_id_review_request() to authenticated;

-- the team: passed or not (a pass also marks the card photo as checked); the website deletes the photo right after
create or replace function public.thai_id_review_decide(p_user uuid, p_ok boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.profiles set thai_id_review = case when p_ok then 'approved' else 'rejected' end, thai_id_review_at = now(),
    thai_id_photo_ok = case when p_ok then true else thai_id_photo_ok end
  where id = p_user and thai_id_review = 'pending';
  if not found then raise exception 'bad_state' using errcode = 'P0001'; end if;
end;
$$;
revoke all on function public.thai_id_review_decide(uuid, boolean) from public, anon;
grant execute on function public.thai_id_review_decide(uuid, boolean) to authenticated;
