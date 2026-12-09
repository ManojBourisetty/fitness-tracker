-- Cloud accounts for My Fitness Journey.
-- One row per user holding the whole app document (the same JSON as a backup
-- file), plus a private Storage bucket for scan photos and report files.
-- Everything is prefixed "fitness" because it can share a Supabase project
-- with other apps.

create table if not exists public.fitness_app_state (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  -- Set by the server on every write; clients use it to detect changes made
  -- on another device (optimistic concurrency).
  updated_at timestamptz not null default now(),
  device text
);

alter table public.fitness_app_state enable row level security;

drop policy if exists "fitness own row: select" on public.fitness_app_state;
drop policy if exists "fitness own row: insert" on public.fitness_app_state;
drop policy if exists "fitness own row: update" on public.fitness_app_state;
drop policy if exists "fitness own row: delete" on public.fitness_app_state;
create policy "fitness own row: select" on public.fitness_app_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "fitness own row: insert" on public.fitness_app_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "fitness own row: update" on public.fitness_app_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "fitness own row: delete" on public.fitness_app_state for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.fitness_app_state_touch()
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

drop trigger if exists fitness_app_state_touch on public.fitness_app_state;
create trigger fitness_app_state_touch before insert or update on public.fitness_app_state
  for each row execute function public.fitness_app_state_touch();

-- Files: private bucket, one folder per user ("<user_id>/<file_id>").
insert into storage.buckets (id, name, public, file_size_limit)
values ('fitness-files', 'fitness-files', false, 26214400)
on conflict (id) do nothing;

drop policy if exists "fitness-files: own folder select" on storage.objects;
drop policy if exists "fitness-files: own folder insert" on storage.objects;
drop policy if exists "fitness-files: own folder update" on storage.objects;
drop policy if exists "fitness-files: own folder delete" on storage.objects;
create policy "fitness-files: own folder select" on storage.objects for select to authenticated
  using (bucket_id = 'fitness-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fitness-files: own folder insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'fitness-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fitness-files: own folder update" on storage.objects for update to authenticated
  using (bucket_id = 'fitness-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fitness-files: own folder delete" on storage.objects for delete to authenticated
  using (bucket_id = 'fitness-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
