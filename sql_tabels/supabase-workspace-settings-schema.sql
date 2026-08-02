create table if not exists public.workspace_settings (
  id text primary key default 'main' check (id = 'main'),
  workspace_name text not null default 'Plataforma de Gestao de Projetos',
  start_route text not null default '/visao-geral',
  compact_density boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.workspace_settings (id)
values ('main')
on conflict (id) do nothing;

alter table public.workspace_settings enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update on public.workspace_settings to authenticated;

drop policy if exists "workspace_settings_select_authenticated" on public.workspace_settings;
create policy "workspace_settings_select_authenticated"
on public.workspace_settings
for select
to authenticated
using (true);

drop policy if exists "workspace_settings_insert_authenticated" on public.workspace_settings;
create policy "workspace_settings_insert_authenticated"
on public.workspace_settings
for insert
to authenticated
with check (updated_by = (select auth.uid()));

drop policy if exists "workspace_settings_update_authenticated" on public.workspace_settings;
create policy "workspace_settings_update_authenticated"
on public.workspace_settings
for update
to authenticated
using (true)
with check (updated_by = (select auth.uid()));
