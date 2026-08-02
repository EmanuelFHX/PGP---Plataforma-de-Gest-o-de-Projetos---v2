create table if not exists public.tasks (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  project_id text not null references public.projects(id) on delete cascade,
  title text not null,
  description text not null default '',
  status text not null default 'A Fazer',
  priority text not null default 'Média',
  owner text not null default 'Sem responsável',
  due_date text not null default 'sem prazo',
  tags text[] not null default '{}',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_user_id_idx on public.tasks(user_id);
create index if not exists tasks_project_id_idx on public.tasks(project_id);
create index if not exists tasks_user_project_idx on public.tasks(user_id, project_id);
create index if not exists tasks_project_status_idx on public.tasks(project_id, status, position);

alter table public.tasks enable row level security;

grant select, insert, update, delete on table public.tasks to authenticated;

drop policy if exists "Usuários visualizam suas tarefas" on public.tasks;
drop policy if exists "Usuários criam tarefas nos próprios projetos" on public.tasks;
drop policy if exists "Usuários editam suas tarefas" on public.tasks;
drop policy if exists "Usuários excluem suas tarefas" on public.tasks;

create policy "Usuários visualizam suas tarefas"
on public.tasks
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Usuários criam tarefas nos próprios projetos"
on public.tasks
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects
    where projects.id = tasks.project_id
      and projects.user_id = (select auth.uid())
  )
);

create policy "Usuários editam suas tarefas"
on public.tasks
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Usuários excluem suas tarefas"
on public.tasks
for delete
to authenticated
using (user_id = (select auth.uid()));
