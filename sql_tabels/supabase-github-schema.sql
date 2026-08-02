create table if not exists public.github_repositories (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  project_id text not null references public.projects(id) on delete cascade,
  repo_owner text not null,
  repo_name text not null,
  repo_url text not null,
  default_branch text not null default 'main',
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, project_id, repo_owner, repo_name)
);

create index if not exists github_repositories_user_id_idx on public.github_repositories(user_id);
create index if not exists github_repositories_project_id_idx on public.github_repositories(project_id);
create index if not exists github_repositories_user_project_idx on public.github_repositories(user_id, project_id);

alter table public.github_repositories enable row level security;

grant select, insert, update, delete on table public.github_repositories to authenticated;

drop policy if exists "Usuários visualizam seus repositórios GitHub" on public.github_repositories;
drop policy if exists "Usuários conectam repositórios aos próprios projetos" on public.github_repositories;
drop policy if exists "Usuários editam seus repositórios GitHub" on public.github_repositories;
drop policy if exists "Usuários removem seus repositórios GitHub" on public.github_repositories;

create policy "Usuários visualizam seus repositórios GitHub"
on public.github_repositories
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Usuários conectam repositórios aos próprios projetos"
on public.github_repositories
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects
    where projects.id = github_repositories.project_id
      and projects.user_id = (select auth.uid())
  )
);

create policy "Usuários editam seus repositórios GitHub"
on public.github_repositories
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Usuários removem seus repositórios GitHub"
on public.github_repositories
for delete
to authenticated
using (user_id = (select auth.uid()));
