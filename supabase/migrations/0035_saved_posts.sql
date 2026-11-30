-- 0035 — saved posts (owner, 1 Dec 2026): save a post, like saving on Instagram; kept with the account and private.
-- Each person reads, adds and removes only their own rows; nobody else (not other users) can see them.
-- Safe to run more than once.

create table if not exists public.saved_posts (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  post_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists saved_posts_user_at on public.saved_posts (user_id, created_at desc);

alter table public.saved_posts enable row level security;

drop policy if exists "saved: read own" on public.saved_posts;
create policy "saved: read own" on public.saved_posts for select to authenticated using (user_id = auth.uid());
drop policy if exists "saved: add own" on public.saved_posts;
create policy "saved: add own" on public.saved_posts for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "saved: remove own" on public.saved_posts;
create policy "saved: remove own" on public.saved_posts for delete to authenticated using (user_id = auth.uid());

-- at most 500 saved posts per person
create or replace function public.saved_posts_cap() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.saved_posts where user_id = new.user_id) >= 500 then
    raise exception 'saved_posts: limit 500';
  end if;
  return new;
end $$;
drop trigger if exists saved_posts_cap on public.saved_posts;
create trigger saved_posts_cap before insert on public.saved_posts for each row execute function public.saved_posts_cap();

grant select, insert, delete on public.saved_posts to authenticated;
