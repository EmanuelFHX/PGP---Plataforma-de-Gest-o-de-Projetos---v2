create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  project_id text references public.projects(id) on delete cascade,
  activity_event_id uuid references public.activity_events(id) on delete cascade,
  type text not null,
  title text not null,
  description text not null default '',
  entity_type text not null default 'workspace',
  entity_id text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (activity_event_id, recipient_id)
);

create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);

create index if not exists notifications_recipient_unread_idx
  on public.notifications (recipient_id, read_at)
  where read_at is null;

alter table public.notifications enable row level security;

grant usage on schema public to authenticated;
grant select, update, delete on public.notifications to authenticated;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
on public.notifications
for select
to authenticated
using (recipient_id = (select auth.uid()));

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
on public.notifications
for update
to authenticated
using (recipient_id = (select auth.uid()))
with check (recipient_id = (select auth.uid()));

drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own"
on public.notifications
for delete
to authenticated
using (recipient_id = (select auth.uid()));

create or replace function public.notify_project_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.project_id is null then
    return new;
  end if;

  insert into public.notifications (
    recipient_id,
    actor_id,
    project_id,
    activity_event_id,
    type,
    title,
    description,
    entity_type,
    entity_id,
    created_at
  )
  select distinct
    recipients.user_id,
    new.user_id,
    new.project_id,
    new.id,
    new.type,
    new.title,
    new.description,
    new.entity_type,
    new.entity_id,
    new.created_at
  from (
    select projects.user_id
    from public.projects
    where projects.id = new.project_id

    union

    select profiles.id as user_id
    from public.project_members
    join public.profiles
      on lower(profiles.email) = lower(project_members.member_email)
    where project_members.project_id = new.project_id
      and project_members.status = 'active'
  ) as recipients
  where recipients.user_id is not null
    and recipients.user_id <> new.user_id
  on conflict (activity_event_id, recipient_id) do nothing;

  return new;
end;
$$;

revoke all on function public.notify_project_activity() from public;

drop trigger if exists activity_events_notify_project_members on public.activity_events;
create trigger activity_events_notify_project_members
after insert on public.activity_events
for each row
execute function public.notify_project_activity();

create or replace function public.notify_project_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient_id uuid;
  project_name text;
begin
  if new.status <> 'pending' then
    return new;
  end if;

  if tg_op = 'UPDATE'
    and old.status is not distinct from new.status
    and old.role is not distinct from new.role
  then
    return new;
  end if;

  select profiles.id
  into recipient_id
  from public.profiles
  where lower(profiles.email) = lower(new.member_email)
  limit 1;

  if recipient_id is null or recipient_id = new.invited_by then
    return new;
  end if;

  select projects.name
  into project_name
  from public.projects
  where projects.id = new.project_id;

  insert into public.notifications (
    recipient_id,
    actor_id,
    project_id,
    type,
    title,
    description,
    entity_type,
    entity_id,
    created_at
  )
  select
    recipient_id,
    new.invited_by,
    new.project_id,
    'project.invite',
    'Convite para projeto',
    'Voce foi convidado para participar de ' || coalesce(project_name, 'um projeto') || '.',
    'project_invite',
    new.id::text,
    now()
  where not exists (
    select 1
    from public.notifications
    where notifications.recipient_id = recipient_id
      and notifications.type = 'project.invite'
      and notifications.entity_id = new.id::text
  );

  return new;
end;
$$;

revoke all on function public.notify_project_invite() from public;

drop trigger if exists project_members_notify_invite on public.project_members;
create trigger project_members_notify_invite
after insert or update of status, role on public.project_members
for each row
execute function public.notify_project_invite();

create or replace function public.notify_pending_invites_for_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is null then
    return new;
  end if;

  insert into public.notifications (
    recipient_id,
    actor_id,
    project_id,
    type,
    title,
    description,
    entity_type,
    entity_id,
    created_at
  )
  select
    new.id,
    project_members.invited_by,
    project_members.project_id,
    'project.invite',
    'Convite para projeto',
    'Voce foi convidado para participar de ' || coalesce(projects.name, 'um projeto') || '.',
    'project_invite',
    project_members.id::text,
    project_members.created_at
  from public.project_members
  left join public.projects
    on projects.id = project_members.project_id
  where project_members.status = 'pending'
    and lower(project_members.member_email) = lower(new.email)
    and new.id <> project_members.invited_by
    and not exists (
      select 1
      from public.notifications
      where notifications.recipient_id = new.id
        and notifications.type = 'project.invite'
        and notifications.entity_id = project_members.id::text
    );

  return new;
end;
$$;

revoke all on function public.notify_pending_invites_for_profile() from public;

drop trigger if exists profiles_notify_pending_invites on public.profiles;
create trigger profiles_notify_pending_invites
after insert or update of email on public.profiles
for each row
execute function public.notify_pending_invites_for_profile();

insert into public.notifications (
  recipient_id,
  actor_id,
  project_id,
  type,
  title,
  description,
  entity_type,
  entity_id,
  created_at
)
select
  profiles.id,
  project_members.invited_by,
  project_members.project_id,
  'project.invite',
  'Convite para projeto',
  'Voce foi convidado para participar de ' || coalesce(projects.name, 'um projeto') || '.',
  'project_invite',
  project_members.id::text,
  project_members.created_at
from public.project_members
join public.profiles
  on lower(profiles.email) = lower(project_members.member_email)
left join public.projects
  on projects.id = project_members.project_id
where project_members.status = 'pending'
  and profiles.id <> project_members.invited_by
  and not exists (
    select 1
    from public.notifications
    where notifications.recipient_id = profiles.id
      and notifications.type = 'project.invite'
      and notifications.entity_id = project_members.id::text
  );

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
