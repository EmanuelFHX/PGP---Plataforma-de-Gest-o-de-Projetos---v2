-- Use apenas durante o desenvolvimento sem login.
-- Quando houver autenticação, substitua estas políticas por regras por usuário/workspace.

drop policy if exists "Tarefas podem ser criadas em desenvolvimento" on public.tasks;
drop policy if exists "Tarefas podem ser editadas em desenvolvimento" on public.tasks;
drop policy if exists "Tarefas podem ser excluídas em desenvolvimento" on public.tasks;

create policy "Tarefas podem ser criadas em desenvolvimento"
on public.tasks
for insert
to anon, authenticated
with check (true);

create policy "Tarefas podem ser editadas em desenvolvimento"
on public.tasks
for update
to anon, authenticated
using (true)
with check (true);

create policy "Tarefas podem ser excluídas em desenvolvimento"
on public.tasks
for delete
to anon, authenticated
using (true);

grant insert, update, delete on table public.tasks to anon, authenticated;
