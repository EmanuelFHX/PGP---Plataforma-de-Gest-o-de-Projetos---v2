create table if not exists public.bugs (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  project_id text not null references public.projects(id) on delete cascade,
  title text not null,
  description text not null default '',
  status text not null default 'Aberto',
  severity text not null default 'Média',
  priority text not null default 'Média',
  environment text not null default 'Não definido',
  owner text not null default 'Sem responsável',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bugs_user_id_idx on public.bugs(user_id);
create index if not exists bugs_project_id_idx on public.bugs(project_id);
create index if not exists bugs_user_project_idx on public.bugs(user_id, project_id);
create index if not exists bugs_project_status_idx on public.bugs(project_id, status, updated_at desc);

alter table public.bugs enable row level security;

grant select, insert, update, delete on table public.bugs to authenticated;

drop policy if exists "Usuários visualizam seus bugs" on public.bugs;
drop policy if exists "Usuários criam bugs nos próprios projetos" on public.bugs;
drop policy if exists "Usuários editam seus bugs" on public.bugs;
drop policy if exists "Usuários excluem seus bugs" on public.bugs;

create policy "Usuários visualizam seus bugs"
on public.bugs
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Usuários criam bugs nos próprios projetos"
on public.bugs
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects
    where projects.id = bugs.project_id
      and projects.user_id = (select auth.uid())
  )
);

create policy "Usuários editam seus bugs"
on public.bugs
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Usuários excluem seus bugs"
on public.bugs
for delete
to authenticated
using (user_id = (select auth.uid()));
