create table if not exists public.projects (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  description text not null,
  status text not null default 'Planejamento',
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  deadline text not null default 'sem definição',
  phase text not null default 'Planejamento',
  team text not null default '0 membros',
  next_step text not null default 'Definir próximo marco',
  stack text[] not null default '{}',
  metric text not null default '',
  secondary_action text not null default 'Detalhes',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_user_id_idx on public.projects(user_id);

alter table public.projects enable row level security;

grant select, insert, update, delete on table public.projects to authenticated;

drop policy if exists "Usuários visualizam seus projetos" on public.projects;
drop policy if exists "Usuários criam seus projetos" on public.projects;
drop policy if exists "Usuários editam seus projetos" on public.projects;
drop policy if exists "Usuários excluem seus projetos" on public.projects;

create policy "Usuários visualizam seus projetos"
on public.projects
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Usuários criam seus projetos"
on public.projects
for insert
to authenticated
with check (user_id = (select auth.uid()));

create policy "Usuários editam seus projetos"
on public.projects
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Usuários excluem seus projetos"
on public.projects
for delete
to authenticated
using (user_id = (select auth.uid()));
