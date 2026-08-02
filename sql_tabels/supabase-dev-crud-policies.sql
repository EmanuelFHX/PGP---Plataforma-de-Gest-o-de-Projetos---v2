-- Use apenas durante o desenvolvimento sem login.
-- Quando houver autenticação, substitua estas políticas por regras por usuário/workspace.

drop policy if exists "Projetos podem ser criados em desenvolvimento" on public.projects;
drop policy if exists "Projetos podem ser editados em desenvolvimento" on public.projects;
drop policy if exists "Projetos podem ser excluídos em desenvolvimento" on public.projects;

create policy "Projetos podem ser criados em desenvolvimento"
on public.projects
for insert
to anon, authenticated
with check (true);

create policy "Projetos podem ser editados em desenvolvimento"
on public.projects
for update
to anon, authenticated
using (true)
with check (true);

create policy "Projetos podem ser excluídos em desenvolvimento"
on public.projects
for delete
to anon, authenticated
using (true);

grant insert, update, delete on table public.projects to anon, authenticated;
