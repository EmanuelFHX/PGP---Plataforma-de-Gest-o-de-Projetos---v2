create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id text not null references public.projects(id) on delete cascade,
  member_email text not null,
  role text not null default 'editor' check (role in ('editor', 'viewer')),
  status text not null default 'pending' check (status in ('pending', 'active', 'declined', 'removed')),
  invited_by uuid not null references auth.users(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, member_email)
);

alter table public.project_members
  drop constraint if exists project_members_status_check;

alter table public.project_members
  add constraint project_members_status_check
  check (status in ('pending', 'active', 'declined', 'removed'));

create index if not exists project_members_project_id_idx
  on public.project_members (project_id);

create index if not exists project_members_member_email_idx
  on public.project_members (lower(member_email));

alter table public.project_members enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.project_members to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.bugs to authenticated;
grant select, insert, update, delete on public.wiki_pages to authenticated;
grant select, insert, update, delete on public.mindmap_nodes to authenticated;
grant select, insert, update, delete on public.github_repositories to authenticated;
grant select, insert on public.activity_events to authenticated;

create or replace function public.is_project_owner(target_project_id text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.projects
    where projects.id = target_project_id
      and projects.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_project_member(target_project_id text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.is_project_owner(target_project_id)
    or exists (
      select 1
      from public.project_members
      where project_members.project_id = target_project_id
        and project_members.status = 'active'
        and lower(project_members.member_email) = lower((select auth.jwt() ->> 'email'))
    );
$$;

create or replace function public.can_edit_project(target_project_id text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.is_project_owner(target_project_id)
    or exists (
      select 1
      from public.project_members
      where project_members.project_id = target_project_id
        and project_members.status = 'active'
        and project_members.role = 'editor'
        and lower(project_members.member_email) = lower((select auth.jwt() ->> 'email'))
    );
$$;

create or replace function public.respond_project_invite(target_member_id uuid, accepted boolean)
returns table (
  id uuid,
  project_id text,
  member_email text,
  role text,
  status text,
  invited_by uuid,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
    update public.project_members
    set
      status = case when accepted then 'active' else 'declined' end,
      updated_at = now()
    where project_members.id = target_member_id
      and project_members.status = 'pending'
      and lower(project_members.member_email) = lower((select auth.jwt() ->> 'email'))
    returning
      project_members.id,
      project_members.project_id,
      project_members.member_email,
      project_members.role,
      project_members.status,
      project_members.invited_by,
      project_members.created_at;
end;
$$;

revoke all on function public.is_project_owner(text) from public;
revoke all on function public.is_project_member(text) from public;
revoke all on function public.can_edit_project(text) from public;
revoke all on function public.respond_project_invite(uuid, boolean) from public;
grant execute on function public.is_project_owner(text) to authenticated;
grant execute on function public.is_project_member(text) to authenticated;
grant execute on function public.can_edit_project(text) to authenticated;
grant execute on function public.respond_project_invite(uuid, boolean) to authenticated;

do $$
declare
  policy_record record;
begin
  for policy_record in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'project_members',
        'projects',
        'tasks',
        'bugs',
        'wiki_pages',
        'mindmap_nodes',
        'github_repositories',
        'activity_events'
      )
  loop
    execute format(
      'drop policy if exists %I on %I.%I',
      policy_record.policyname,
      policy_record.schemaname,
      policy_record.tablename
    );
  end loop;
end $$;

drop policy if exists "project_members_select_related" on public.project_members;
create policy "project_members_select_related"
on public.project_members
for select
to authenticated
using (
  invited_by = (select auth.uid())
  or lower(member_email) = lower((select auth.jwt() ->> 'email'))
  or public.is_project_owner(project_id)
);

drop policy if exists "project_members_insert_owner" on public.project_members;
create policy "project_members_insert_owner"
on public.project_members
for insert
to authenticated
with check (
  invited_by = (select auth.uid())
  and public.is_project_owner(project_id)
);

drop policy if exists "project_members_update_owner" on public.project_members;
create policy "project_members_update_owner"
on public.project_members
for update
to authenticated
using (public.is_project_owner(project_id))
with check (public.is_project_owner(project_id));

drop policy if exists "project_members_delete_owner_or_self" on public.project_members;
create policy "project_members_delete_owner_or_self"
on public.project_members
for delete
to authenticated
using (
  public.is_project_owner(project_id)
  or lower(member_email) = lower((select auth.jwt() ->> 'email'))
);

drop policy if exists "Usuários visualizam seus projetos" on public.projects;
drop policy if exists "Usuários criam seus projetos" on public.projects;
drop policy if exists "Usuários editam seus projetos" on public.projects;
drop policy if exists "Usuários excluem seus projetos" on public.projects;
drop policy if exists "projects_select_owner_or_member" on public.projects;
drop policy if exists "projects_insert_owner" on public.projects;
drop policy if exists "projects_update_owner" on public.projects;
drop policy if exists "projects_delete_owner" on public.projects;

create policy "projects_select_owner_or_member"
on public.projects
for select
to authenticated
using (
  user_id = (select auth.uid())
  or public.is_project_member(id)
);

create policy "projects_insert_owner"
on public.projects
for insert
to authenticated
with check (user_id = (select auth.uid()));

create policy "projects_update_owner"
on public.projects
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "projects_delete_owner"
on public.projects
for delete
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Usuários visualizam suas tarefas" on public.tasks;
drop policy if exists "Usuários criam tarefas nos próprios projetos" on public.tasks;
drop policy if exists "Usuários editam suas tarefas" on public.tasks;
drop policy if exists "Usuários excluem suas tarefas" on public.tasks;
drop policy if exists "tasks_select_project_member" on public.tasks;
drop policy if exists "tasks_insert_project_member" on public.tasks;
drop policy if exists "tasks_update_project_member" on public.tasks;
drop policy if exists "tasks_delete_project_member" on public.tasks;

create policy "tasks_select_project_member"
on public.tasks
for select
to authenticated
using (public.is_project_member(project_id));

create policy "tasks_insert_project_member"
on public.tasks
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and public.can_edit_project(project_id)
);

create policy "tasks_update_project_member"
on public.tasks
for update
to authenticated
using (public.can_edit_project(project_id))
with check (public.can_edit_project(project_id));

create policy "tasks_delete_project_member"
on public.tasks
for delete
to authenticated
using (public.can_edit_project(project_id));

drop policy if exists "Usuários visualizam seus bugs" on public.bugs;
drop policy if exists "Usuários criam bugs nos próprios projetos" on public.bugs;
drop policy if exists "Usuários editam seus bugs" on public.bugs;
drop policy if exists "Usuários excluem seus bugs" on public.bugs;
drop policy if exists "bugs_select_project_member" on public.bugs;
drop policy if exists "bugs_insert_project_member" on public.bugs;
drop policy if exists "bugs_update_project_member" on public.bugs;
drop policy if exists "bugs_delete_project_member" on public.bugs;

create policy "bugs_select_project_member"
on public.bugs
for select
to authenticated
using (public.is_project_member(project_id));

create policy "bugs_insert_project_member"
on public.bugs
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and public.can_edit_project(project_id)
);

create policy "bugs_update_project_member"
on public.bugs
for update
to authenticated
using (public.can_edit_project(project_id))
with check (public.can_edit_project(project_id));

create policy "bugs_delete_project_member"
on public.bugs
for delete
to authenticated
using (public.can_edit_project(project_id));

drop policy if exists "Usuários visualizam suas páginas da wiki" on public.wiki_pages;
drop policy if exists "Usuários criam páginas nos próprios projetos" on public.wiki_pages;
drop policy if exists "Usuários editam suas páginas da wiki" on public.wiki_pages;
drop policy if exists "Usuários excluem suas páginas da wiki" on public.wiki_pages;
drop policy if exists "wiki_pages_select_project_member" on public.wiki_pages;
drop policy if exists "wiki_pages_insert_project_member" on public.wiki_pages;
drop policy if exists "wiki_pages_update_project_member" on public.wiki_pages;
drop policy if exists "wiki_pages_delete_project_member" on public.wiki_pages;

create policy "wiki_pages_select_project_member"
on public.wiki_pages
for select
to authenticated
using (public.is_project_member(project_id));

create policy "wiki_pages_insert_project_member"
on public.wiki_pages
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and public.can_edit_project(project_id)
);

create policy "wiki_pages_update_project_member"
on public.wiki_pages
for update
to authenticated
using (public.can_edit_project(project_id))
with check (public.can_edit_project(project_id));

create policy "wiki_pages_delete_project_member"
on public.wiki_pages
for delete
to authenticated
using (public.can_edit_project(project_id));

drop policy if exists "Usuários visualizam seus nós do mapa mental" on public.mindmap_nodes;
drop policy if exists "Usuários criam nós nos próprios projetos" on public.mindmap_nodes;
drop policy if exists "Usuários editam seus nós do mapa mental" on public.mindmap_nodes;
drop policy if exists "Usuários excluem seus nós do mapa mental" on public.mindmap_nodes;
drop policy if exists "mindmap_nodes_select_project_member" on public.mindmap_nodes;
drop policy if exists "mindmap_nodes_insert_project_member" on public.mindmap_nodes;
drop policy if exists "mindmap_nodes_update_project_member" on public.mindmap_nodes;
drop policy if exists "mindmap_nodes_delete_project_member" on public.mindmap_nodes;

create policy "mindmap_nodes_select_project_member"
on public.mindmap_nodes
for select
to authenticated
using (public.is_project_member(project_id));

create policy "mindmap_nodes_insert_project_member"
on public.mindmap_nodes
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and public.can_edit_project(project_id)
);

create policy "mindmap_nodes_update_project_member"
on public.mindmap_nodes
for update
to authenticated
using (public.can_edit_project(project_id))
with check (public.can_edit_project(project_id));

create policy "mindmap_nodes_delete_project_member"
on public.mindmap_nodes
for delete
to authenticated
using (public.can_edit_project(project_id));

drop policy if exists "Usuários visualizam seus repositórios GitHub" on public.github_repositories;
drop policy if exists "Usuários conectam repositórios aos próprios projetos" on public.github_repositories;
drop policy if exists "Usuários editam seus repositórios GitHub" on public.github_repositories;
drop policy if exists "Usuários removem seus repositórios GitHub" on public.github_repositories;
drop policy if exists "github_repositories_select_project_member" on public.github_repositories;
drop policy if exists "github_repositories_insert_project_member" on public.github_repositories;
drop policy if exists "github_repositories_update_project_member" on public.github_repositories;
drop policy if exists "github_repositories_delete_project_member" on public.github_repositories;

create policy "github_repositories_select_project_member"
on public.github_repositories
for select
to authenticated
using (public.is_project_member(project_id));

create policy "github_repositories_insert_project_member"
on public.github_repositories
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and public.can_edit_project(project_id)
);

create policy "github_repositories_update_project_member"
on public.github_repositories
for update
to authenticated
using (public.can_edit_project(project_id))
with check (public.can_edit_project(project_id));

create policy "github_repositories_delete_project_member"
on public.github_repositories
for delete
to authenticated
using (public.can_edit_project(project_id));

drop policy if exists "activity_events_select_own" on public.activity_events;
drop policy if exists "activity_events_insert_own" on public.activity_events;
drop policy if exists "activity_events_select_project_member" on public.activity_events;
drop policy if exists "activity_events_insert_project_member" on public.activity_events;

create policy "activity_events_select_project_member"
on public.activity_events
for select
to authenticated
using (
  user_id = (select auth.uid())
  or (
    project_id is not null
    and public.is_project_member(project_id)
  )
);

create policy "activity_events_insert_project_member"
on public.activity_events
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and (
    project_id is null
    or public.can_edit_project(project_id)
  )
);
