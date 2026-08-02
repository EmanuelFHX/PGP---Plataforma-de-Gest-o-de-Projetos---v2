create table if not exists public.wiki_pages (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  project_id text not null references public.projects(id) on delete cascade,
  title text not null,
  content text not null default '',
  category text not null default 'Geral',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists wiki_pages_user_id_idx on public.wiki_pages(user_id);
create index if not exists wiki_pages_project_id_idx on public.wiki_pages(project_id);
create index if not exists wiki_pages_user_project_idx on public.wiki_pages(user_id, project_id);
create index if not exists wiki_pages_project_updated_idx on public.wiki_pages(project_id, updated_at desc);

alter table public.wiki_pages enable row level security;

grant select, insert, update, delete on table public.wiki_pages to authenticated;

drop policy if exists "Usuários visualizam suas páginas da wiki" on public.wiki_pages;
drop policy if exists "Usuários criam páginas nos próprios projetos" on public.wiki_pages;
drop policy if exists "Usuários editam suas páginas da wiki" on public.wiki_pages;
drop policy if exists "Usuários excluem suas páginas da wiki" on public.wiki_pages;

create policy "Usuários visualizam suas páginas da wiki"
on public.wiki_pages
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Usuários criam páginas nos próprios projetos"
on public.wiki_pages
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.projects
    where projects.id = wiki_pages.project_id
      and projects.user_id = (select auth.uid())
  )
);

create policy "Usuários editam suas páginas da wiki"
on public.wiki_pages
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Usuários excluem suas páginas da wiki"
on public.wiki_pages
for delete
to authenticated
using (user_id = (select auth.uid()));
