-- Core schema: roles, workspaces, profiles, settings, audit log, notifications,
-- and the security rules every later table builds on.
--
-- Conventions
--   * Helper functions live in schema `app`, which PostgREST does not expose.
--   * Browser-callable procedures live in `public` (e.g. public.log_action).
--   * Security definer functions pin `search_path = ''` and qualify every name.
--   * Every table has row level security enabled; anon gets no table access.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.app_role as enum (
  'shipping_staff', 'shipping_head', 'planner', 'planning_supervisor', 'warehouse', 'admin'
);

create type public.workspace_kind as enum ('live', 'demo');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  workspace public.workspace_kind not null,
  display_name text not null,
  role public.app_role not null,
  lang text not null default 'en' check (lang in ('en', 'vi')),
  theme text not null default 'light' check (theme in ('light', 'dark')),
  text_size text not null default 'default' check (text_size in ('small', 'default', 'large', 'extra-large')),
  notify_activity boolean not null default true,
  notify_planning boolean not null default true,
  weekly_email boolean not null default true,
  disabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.app_settings (
  workspace public.workspace_kind primary key,
  monthly_ai_budget_sgd numeric(10, 2),
  sgd_per_usd numeric(8, 4) not null default 1.35,
  stale_stock_days int not null default 3
);

insert into public.app_settings (workspace) values ('live'), ('demo');

create table public.audit_log (
  id bigint generated always as identity primary key,
  workspace public.workspace_kind not null,
  actor_id uuid,              -- no FK: audit rows outlive deleted users
  actor_name text,
  actor_role public.app_role,
  feature text,
  object text,
  action text,
  original text,
  effective text,
  reason text,
  view text,
  created_at timestamptz not null default now(),
  -- Bound row size on an append-only table.
  constraint audit_log_short_text_len check (
    length(feature) <= 200 and length(object) <= 200 and length(action) <= 200 and length(view) <= 200
  ),
  constraint audit_log_long_text_len check (
    length(original) <= 2000 and length(effective) <= 2000 and length(reason) <= 2000
  )
);

create index audit_log_workspace_created_idx on public.audit_log (workspace, created_at desc);
create index audit_log_workspace_object_idx on public.audit_log (workspace, object);

create table public.notifications (
  id bigint generated always as identity primary key,
  workspace public.workspace_kind not null,
  recipient_role public.app_role,
  recipient_id uuid references public.profiles (id) on delete cascade,
  -- Who created it. Browser inserts always record the caller (default plus
  -- policy check); null only for rows written by the server (seed, service role).
  sender_id uuid default auth.uid() references public.profiles (id) on delete set null,
  source text,
  object text,
  issue text,
  view text,
  created_at timestamptz not null default now()
);

create index notifications_workspace_created_idx on public.notifications (workspace, created_at desc);

create table public.notification_reads (
  notification_id bigint not null references public.notifications (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);

create index notification_reads_user_idx on public.notification_reads (user_id);

-- ---------------------------------------------------------------------------
-- Helper functions (schema app, not exposed to the API)
-- ---------------------------------------------------------------------------
create schema app;
revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;

-- Workspace of the signed-in user (null when there is no profile).
create function app.current_workspace()
returns public.workspace_kind
language sql stable security definer set search_path = ''
as $$
  select p.workspace from public.profiles p where p.id = auth.uid()
$$;

-- Role of the signed-in user (null when there is no profile).
create function app.current_app_role()
returns public.app_role
language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p where p.id = auth.uid()
$$;

-- True when the signed-in user has a profile that is not disabled.
create function app.is_active()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and not p.disabled
  )
$$;

-- True when the signed-in user is active and has one of the given roles.
create function app.has_role(variadic roles public.app_role[])
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and not p.disabled and p.role = any (roles)
  )
$$;

-- Audit rows can only be added. Raises on UPDATE, DELETE and TRUNCATE for
-- every role, including the table owner and service_role.
create function app.audit_log_immutable()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only' using errcode = 'P0001';
end
$$;

create trigger audit_log_immutable
  before update or delete on public.audit_log
  for each row execute function app.audit_log_immutable();

create trigger audit_log_immutable_truncate
  before truncate on public.audit_log
  for each statement execute function app.audit_log_immutable();

revoke all on all functions in schema app from public;
grant execute on function
  app.current_workspace(),
  app.current_app_role(),
  app.is_active(),
  app.has_role(public.app_role[])
to authenticated, service_role;

-- True when the given profile is in the signed-in user's workspace. Security
-- definer so non-admins can address colleagues whose profiles they cannot
-- read; returns false alike for unknown ids and other workspaces.
create function app.is_workspace_member(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = target and p.workspace = app.current_workspace()
  )
$$;

revoke all on function app.is_workspace_member(uuid) from public;
grant execute on function app.is_workspace_member(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Browser-callable procedures (public schema)
-- ---------------------------------------------------------------------------

-- The only way the browser writes to the audit log. Workspace and actor come
-- from the caller's profile, never from the arguments.
create function public.log_action(
  feature text,
  object text,
  action text,
  original text,
  effective text,
  reason text,
  view text
)
returns bigint
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  new_id bigint;
begin
  select * into me from public.profiles p where p.id = auth.uid() and not p.disabled;
  if not found then
    raise exception 'not allowed: no active profile' using errcode = '42501';
  end if;

  insert into public.audit_log (
    workspace, actor_id, actor_name, actor_role,
    feature, object, action, original, effective, reason, view
  ) values (
    me.workspace, me.id, me.display_name, me.role,
    log_action.feature, log_action.object, log_action.action, log_action.original,
    log_action.effective, log_action.reason, log_action.view
  )
  returning id into new_id;

  return new_id;
end
$$;

revoke all on function public.log_action(text, text, text, text, text, text, text) from public, anon, service_role;
grant execute on function public.log_action(text, text, text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges. Supabase grants everything on new public tables to anon and
-- authenticated by default; replace that with exactly what is needed.
-- ---------------------------------------------------------------------------
revoke all on table
  public.profiles, public.app_settings, public.audit_log,
  public.notifications, public.notification_reads
from anon, authenticated;

-- Identity sequences are used implicitly by inserts; nobody needs them directly.
revoke all on sequence public.audit_log_id_seq, public.notifications_id_seq
from anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (lang, theme, text_size, notify_activity, notify_planning, weekly_email)
  on table public.profiles to authenticated;

grant select on table public.app_settings to authenticated;

grant select on table public.audit_log to authenticated;

grant select on table public.notifications to authenticated;
grant insert (workspace, recipient_role, recipient_id, source, object, issue, view)
  on table public.notifications to authenticated;

grant select on table public.notification_reads to authenticated;
grant insert (notification_id, user_id) on table public.notification_reads to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.audit_log enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;

-- profiles: a user can always read their own row, even when disabled, so the
-- app can show "account disabled". Active admins read their whole workspace.
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_select_admin on public.profiles
  for select to authenticated
  using (
    (select app.is_active())
    and (select app.has_role('admin'))
    and workspace = (select app.current_workspace())
  );

-- Only preference columns are updatable (column grants above).
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and (select app.is_active()))
  with check (id = (select auth.uid()));

-- app_settings: readable by active users of the workspace.
create policy app_settings_select on public.app_settings
  for select to authenticated
  using ((select app.is_active()) and workspace = (select app.current_workspace()));

-- audit_log: same workspace; shipping staff only see AI Document Checking.
-- Inserts only through public.log_action (no insert grant).
create policy audit_log_select on public.audit_log
  for select to authenticated
  using (
    (select app.is_active())
    and workspace = (select app.current_workspace())
    and (
      (select app.has_role('shipping_head', 'planning_supervisor', 'admin'))
      or ((select app.has_role('shipping_staff')) and feature = 'AI Document Checking')
    )
  );

-- notifications: same workspace, addressed to the caller, the caller's role,
-- or to everyone (both recipients null).
create policy notifications_select on public.notifications
  for select to authenticated
  using (
    (select app.is_active())
    and workspace = (select app.current_workspace())
    and (
      (recipient_id is null and recipient_role is null)
      or recipient_id = (select auth.uid())
      or recipient_role = (select app.current_app_role())
    )
  );

create policy notifications_insert on public.notifications
  for insert to authenticated
  with check (
    (select app.is_active())
    and workspace = (select app.current_workspace())
    and sender_id = (select auth.uid())
    and (recipient_id is null or app.is_workspace_member(recipient_id))
  );

-- notification_reads: own rows only, for notifications the caller can see.
create policy notification_reads_select on public.notification_reads
  for select to authenticated
  using ((select app.is_active()) and user_id = (select auth.uid()));

create policy notification_reads_insert on public.notification_reads
  for insert to authenticated
  with check (
    (select app.is_active())
    and user_id = (select auth.uid())
    and exists (select 1 from public.notifications n where n.id = notification_id)
  );

-- ---------------------------------------------------------------------------
-- Realtime: the app subscribes to new notifications and read markers.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.notifications, public.notification_reads;
  end if;
end
$$;
