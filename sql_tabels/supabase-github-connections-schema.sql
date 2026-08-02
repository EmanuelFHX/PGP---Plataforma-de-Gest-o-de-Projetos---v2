create table if not exists public.github_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  github_username text,
  github_user_id bigint,
  access_token text not null,
  scopes text[] not null default '{}',
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.github_oauth_states (
  state text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  redirect_origin text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes'
);

alter table public.github_connections enable row level security;
alter table public.github_oauth_states enable row level security;

revoke all on table public.github_connections from anon;
revoke all on table public.github_connections from authenticated;
revoke all on table public.github_oauth_states from anon;
revoke all on table public.github_oauth_states from authenticated;

create or replace function public.save_github_connection(
  p_access_token text,
  p_github_username text default null,
  p_github_user_id bigint default null,
  p_scopes text[] default '{}'
)
returns table (
  github_username text,
  connected_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Usuario nao autenticado.';
  end if;

  if p_access_token is null or length(trim(p_access_token)) = 0 then
    raise exception 'Token do GitHub ausente.';
  end if;

  insert into public.github_connections (
    user_id,
    github_username,
    github_user_id,
    access_token,
    scopes,
    connected_at,
    updated_at
  )
  values (
    v_user_id,
    nullif(trim(p_github_username), ''),
    p_github_user_id,
    p_access_token,
    coalesce(p_scopes, '{}'),
    now(),
    now()
  )
  on conflict (user_id) do update
    set github_username = excluded.github_username,
        github_user_id = excluded.github_user_id,
        access_token = excluded.access_token,
        scopes = excluded.scopes,
        updated_at = now()
  returning
    public.github_connections.github_username,
    public.github_connections.connected_at,
    public.github_connections.updated_at
  into
    github_username,
    connected_at,
    updated_at;

  return next;
end;
$$;

create or replace function public.get_my_github_connection()
returns table (
  github_username text,
  connected_at timestamptz,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select github_username, connected_at, updated_at
  from public.github_connections
  where user_id = auth.uid()
  limit 1;
$$;

create or replace function public.disconnect_github_connection()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Usuario nao autenticado.';
  end if;

  delete from public.github_connections
  where user_id = auth.uid();
end;
$$;

revoke all on function public.save_github_connection(text, text, bigint, text[]) from public;
revoke all on function public.get_my_github_connection() from public;
revoke all on function public.disconnect_github_connection() from public;

grant execute on function public.save_github_connection(text, text, bigint, text[]) to authenticated;
grant execute on function public.get_my_github_connection() to authenticated;
grant execute on function public.disconnect_github_connection() to authenticated;
