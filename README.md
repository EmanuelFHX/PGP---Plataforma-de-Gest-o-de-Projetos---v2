# PGP - Plataforma de Gestao de Projetos

O PGP e uma aplicacao React + Vite para centralizar projetos, tarefas, kanban, bugs, wiki, GitHub, mapa mental, historico e configuracoes em uma experiencia unica de gestao.

Esta base trabalha com Supabase Auth e dados reais. Dados de demonstracao foram removidos: quando uma tabela ainda nao estiver conectada ou nao houver registros, a interface exibe estados vazios.

## Modulos

- Login com Supabase Auth
- Visao Geral do workspace
- Projetos com criacao e edicao
- Detalhe do Projeto
- Tarefas com CRUD real
- Kanban com drag-and-drop e posicao persistida
- Bugs com CRUD real
- Wiki com paginas Markdown reais
- Mapa Mental com nos reais e posicao persistida
- GitHub preparado para integracao real
- GitHub privado via Supabase Edge Function
- GitHub OAuth por usuario para repositorios privados
- Atividade recente baseada em eventos reais
- Historico completo com filtros por projeto e tipo de evento
- Alertas por projeto para dono e membros ativos
- Perfil com dados e avatar do usuario
- Configuracoes de workspace salvas no Supabase
- Convites pendentes de participantes por e-mail
- Permissoes por papel: dono, editor e visualizador

## Como Rodar

Crie `.env.local` com:

```bash
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anon
```

Instale e rode:

```bash
npm install
npm run dev -- --port 4173
```

Acesse:

```text
http://127.0.0.1:4173/
```

## Supabase

Execute no SQL Editor os arquivos da pasta `sql_tabels`:

```text
supabase-schema.sql
supabase-tasks-schema.sql
supabase-bugs-schema.sql
supabase-wiki-schema.sql
supabase-mindmap-schema.sql
supabase-github-schema.sql
supabase-activity-schema.sql
supabase-auth-rls.sql
supabase-collaboration-schema.sql
supabase-profiles-schema.sql
supabase-workspace-settings-schema.sql
supabase-notifications-schema.sql
supabase-github-connections-schema.sql
```

Se voce ja executou seeds antigos de demonstracao, execute uma vez:

```text
supabase-clean-demo-data.sql
```

Esse script remove somente os registros antigos sem `user_id`, preservando dados criados por usuarios autenticados.

## Estrutura

```text
src/
|-- App.jsx
|-- components/
|-- contexts/
|-- data/
|-- layouts/
|-- pages/
|-- services/
|-- utils/
`-- styles.css
```

## Build

```bash
npm run build
```

## GitHub Privado

Nunca coloque token do GitHub no frontend. Para repositorios privados, use a Edge Function `github-sync`.

1. Revogue qualquer token que tenha sido exposto.
2. Crie um novo token no GitHub com acesso minimo ao repositorio.
3. Salve o token como secret no Supabase:

```bash
supabase secrets set GITHUB_TOKEN=github_pat_novo_token --project-ref seu-project-ref
```

4. Implante a funcao:

```bash
supabase functions deploy github-sync --project-ref seu-project-ref
```

O frontend tenta usar `github-sync` primeiro. Se a funcao nao existir, ele usa a API publica do GitHub como fallback.

### OAuth por usuario

Para que cada usuario sincronize apenas repositorios aos quais a propria conta GitHub tem acesso, use a Edge Function `github-oauth`.

1. Crie um OAuth App no GitHub com callback da Edge Function:

```text
https://seu-projeto.supabase.co/functions/v1/github-oauth/callback
```

2. Salve o Client ID e o Client Secret como secrets no Supabase:

```bash
supabase secrets set GITHUB_OAUTH_CLIENT_ID=seu_client_id --project-ref seu-project-ref
supabase secrets set GITHUB_OAUTH_CLIENT_SECRET=seu_client_secret --project-ref seu-project-ref
supabase secrets set APP_ORIGIN=https://sua-url.vercel.app --project-ref seu-project-ref
```

3. Adicione as URLs locais em `Authentication > URL Configuration` para o login principal do app:

```text
http://localhost:5173/**
http://127.0.0.1:5173/**
http://localhost:4173/**
http://127.0.0.1:4173/**
```

4. Execute `supabase-github-connections-schema.sql`.
5. Implante as Edge Functions:

```bash
supabase functions deploy github-oauth --project-ref seu-project-ref
supabase functions deploy github-sync --project-ref seu-project-ref
```

Depois disso, o botao `Conectar GitHub` na tela GitHub inicia o OAuth proprio do PGP, salva a conexao do usuario atual e usa esse token por usuario na sincronizacao. `GITHUB_TOKEN` fica apenas como fallback de desenvolvimento.

## Proximos Passos

- Evoluir workspace unico para multiplos workspaces.
- Criar tela de seguranca com troca de senha e sessoes.
- Revisar responsividade em mobile, notebook e monitor grande.
