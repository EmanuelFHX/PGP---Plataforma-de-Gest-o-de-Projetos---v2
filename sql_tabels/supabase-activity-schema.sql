create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id text references public.projects(id) on delete set null,
  type text not null,
  title text not null,
  description text not null default '',
  entity_type text not null default 'workspace',
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activity_events_user_created_idx
  on public.activity_events (user_id, created_at desc);

create index if not exists activity_events_project_created_idx
  on public.activity_events (project_id, created_at desc);

alter table public.activity_events enable row level security;

drop policy if exists "activity_events_select_own" on public.activity_events;
create policy "activity_events_select_own"
on public.activity_events
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "activity_events_insert_own" on public.activity_events;
create policy "activity_events_insert_own"
on public.activity_events
for insert
to authenticated
with check ((select auth.uid()) = user_id);

grant usage on schema public to authenticated;
grant select, insert on public.activity_events to authenticated;
