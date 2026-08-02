-- Remove registros antigos de demonstração criados antes do uso com dados reais.
-- Execute uma vez no SQL Editor do Supabase, depois dos schemas/RLS.

delete from public.tasks
where user_id is null
  and id in (
    'task-detalhe-projeto',
    'task-tela-tarefas',
    'task-estruturar-bugs',
    'task-conectar-wiki',
    'task-refinar-shell'
  );

delete from public.projects
where user_id is null
  and id in (
    'pgp',
    'portfolio-pessoal',
    'template-react'
  );
