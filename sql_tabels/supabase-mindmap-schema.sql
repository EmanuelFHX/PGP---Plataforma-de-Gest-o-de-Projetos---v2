create table if not exists public.mindmap_nodes (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  project_id text not null references public.projects(id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'Geral',
  tone text not null default 'blue',
  x numeric(5,2) not null default 50 check (x >= 0 and x <= 100),
  y numeric(5,2) not null default 50 check (y >= 0 and y <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mindmap_nodes_user_id_idx on public.mindmap_nodes(user_id);
create index if not exists mindmap_nodes_project_id_idx on public.mindmap_nodes(project_id);
create index if not exists mindmap_nodes_user_project_idx on public.mindmap_nodes(user_id, project_id);

alter table public.mindmap_nodes enable row level security;

grant select, insert, update, delete on table public.mindmap_nodes to authenticated;

drop policy if exists "Usuários visualizam seus nós do mapa mental" on public.mindmap_nodes;
drop policy if exists "Usuários criam nós nos próprios projetos" on public.mindmap_nodes;
drop policy if exists "Usuários editam seus nós do mapa mental" on public.mindmap_nodes;
drop policy if exists "Usuários excluem seus nós do mapa mental" on public.mindmap_nodes;

create policy "Usuários visualizam seus nós do mapa mental"
on public.mindmap_nodes
for select
to authenticated
using (user_id = (select auth.uid()));

create table if not exists public.mindmap_connections (
  id text primary key,
  project_id text not null references public.projects(id) on delete cascade,
  source_node_id text not null references public.mindmap_nodes(id) on delete cascade,
  target_node_id text not null references public.mindmap_nodes(id) on delete cascade,
  label text not null default '',
  tone text not null default 'blue',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (source_node_id <> target_node_id),
  unique (project_id, source_node_id, target_node_id)
);

create index if not exists mindmap_connections_project_id_idx on public.mindmap_connections(project_id);
create index if not exists mindmap_connections_source_idx on public.mindmap_connections(source_node_id);
create index if not exists mindmap_connections_target_idx on public.mindmap_connections(target_node_id);

alter table public.mindmap_connections enable row level security;

grant select, insert, update, delete on table public.mindmap_connections to authenticated;

drop policy if exists "mindmap_connections_select_project_member" on public.mindmap_connections;
drop policy if exists "mindmap_connections_insert_project_editor" on public.mindmap_connections;
drop policy if exists "mindmap_connections_update_project_editor" on public.mindmap_connections;
drop policy if exists "mindmap_connections_delete_project_editor" on public.mindmap_connections;

create policy "mindmap_connections_select_project_member"
on public.mindmap_connections
for select
to authenticated
using (public.is_project_member(project_id));

create policy "mindmap_connections_insert_project_editor"
on public.mindmap_connections
for insert
to authenticated
with check (
  public.can_edit_project(project_id)
  and exists (
    select 1
    from public.mindmap_nodes source_node
    where source_node.id = mindmap_connections.source_node_id
      and source_node.project_id = mindmap_connections.project_id
  )
  and exists (
    select 1
    from public.mindmap_nodes target_node
    where target_node.id = mindmap_connections.target_node_id
      and target_node.project_id = mindmap_connections.project_id
  )
);

create policy "mindmap_connections_update_project_editor"
on public.mindmap_connections
for update
to authenticated
using (public.can_edit_project(project_id))
with check (public.can_edit_project(project_id));

create policy "mindmap_connections_delete_project_editor"
on public.mindmap_connections
for delete
to authenticated
using (public.can_edit_project(project_id));

create policy "Usuários criam nós nos próprios projetos"
on public.mindmap_nodes
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects
    where projects.id = mindmap_nodes.project_id
      and projects.user_id = (select auth.uid())
  )
);

create policy "Usuários editam seus nós do mapa mental"
on public.mindmap_nodes
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Usuários excluem seus nós do mapa mental"
on public.mindmap_nodes
for delete
to authenticated
using (user_id = (select auth.uid()));
