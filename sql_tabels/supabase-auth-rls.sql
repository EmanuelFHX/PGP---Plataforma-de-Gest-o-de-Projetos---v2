-- Políticas definitivas para uso com Supabase Auth.
-- Execute depois de criar as tabelas projects/tasks e depois de abandonar as políticas dev abertas.

alter table public.projects
add column if not exists user_id uuid references auth.users(id) on delete cascade;

alter table public.projects
alter column user_id set default auth.uid();

create index if not exists projects_user_id_idx on public.projects(user_id);

alter table public.tasks
add column if not exists user_id uuid references auth.users(id) on delete cascade;

alter table public.tasks
alter column user_id set default auth.uid();

create index if not exists tasks_user_id_idx on public.tasks(user_id);
create index if not exists tasks_user_project_idx on public.tasks(user_id, project_id);

alter table public.projects enable row level security;
alter table public.tasks enable row level security;

drop policy if exists "Projetos visíveis para visitantes" on public.projects;
drop policy if exists "Projetos podem ser criados em desenvolvimento" on public.projects;
drop policy if exists "Projetos podem ser editados em desenvolvimento" on public.projects;
drop policy if exists "Projetos podem ser excluídos em desenvolvimento" on public.projects;

drop policy if exists "Tarefas visíveis para visitantes" on public.tasks;
drop policy if exists "Tarefas podem ser criadas em desenvolvimento" on public.tasks;
drop policy if exists "Tarefas podem ser editadas em desenvolvimento" on public.tasks;
drop policy if exists "Tarefas podem ser excluídas em desenvolvimento" on public.tasks;

revoke all on table public.projects from anon;
revoke all on table public.tasks from anon;

grant select, insert, update, delete on table public.projects to authenticated;
grant select, insert, update, delete on table public.tasks to authenticated;

create policy "Usuários visualizam seus projetos"
on public.projects
for select
to authenticated
using (
  (select auth.uid()) is not null
  and user_id = (select auth.uid())
);

create policy "Usuários criam seus projetos"
on public.projects
for insert
to authenticated
with check (
  (select auth.uid()) is not null
  and user_id = (select auth.uid())
);

create policy "Usuários editam seus projetos"
on public.projects
for update
to authenticated
using (
  (select auth.uid()) is not null
  and user_id = (select auth.uid())
)
with check (
  (select auth.uid()) is not null
  and user_id = (select auth.uid())
);

create policy "Usuários excluem seus projetos"
on public.projects
for delete
to authenticated
using (
  (select auth.uid()) is not null
  and user_id = (select auth.uid())
);

create policy "Usuários visualizam suas tarefas"
on public.tasks
for select
to authenticated
using (
  (select auth.uid()) is not null
  and user_id = (select auth.uid())
);

create policy "Usuários criam tarefas nos próprios projetos"
on public.tasks
for insert
to authenticated
with check (
  (select auth.uid()) is not null
  and user_id = (select auth.uid())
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
using (
  (select auth.uid()) is not null
  and user_id = (select auth.uid())
)
with check (
  (select auth.uid()) is not null
  and user_id = (select auth.uid())
);

create policy "Usuários excluem suas tarefas"
on public.tasks
for delete
to authenticated
using (
  (select auth.uid()) is not null
  and user_id = (select auth.uid())
);
