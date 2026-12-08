-- Cloud sync for My Fitness Journey.
-- One row per user holding the whole app document (the same JSON as a backup
-- file), plus a private Storage bucket for scan photos and report files.

create table if not exists public.app_state (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  -- Set by the server on every write; clients use it to detect changes made
  -- on another device (optimistic concurrency).
  updated_at timestamptz not null default now(),
  device text
);

alter table public.app_state enable row level security;

drop policy if exists "own row: select" on public.app_state;
drop policy if exists "own row: insert" on public.app_state;
drop policy if exists "own row: update" on public.app_state;
drop policy if exists "own row: delete" on public.app_state;
create policy "own row: select" on public.app_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "own row: insert" on public.app_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own row: update" on public.app_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own row: delete" on public.app_state for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.app_state_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- clock_timestamp() so two writes in one transaction still differ.
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists app_state_touch on public.app_state;
create trigger app_state_touch before insert or update on public.app_state
  for each row execute function public.app_state_touch();

-- Files: private bucket, one folder per user ("<user_id>/<file_id>").
insert into storage.buckets (id, name, public, file_size_limit)
values ('user-files', 'user-files', false, 26214400)
on conflict (id) do nothing;

drop policy if exists "user-files: own folder select" on storage.objects;
drop policy if exists "user-files: own folder insert" on storage.objects;
drop policy if exists "user-files: own folder update" on storage.objects;
drop policy if exists "user-files: own folder delete" on storage.objects;
create policy "user-files: own folder select" on storage.objects for select to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "user-files: own folder insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "user-files: own folder update" on storage.objects for update to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "user-files: own folder delete" on storage.objects for delete to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
