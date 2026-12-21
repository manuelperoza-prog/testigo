-- Testigo — Migración inicial (0001_init.sql)
-- Incluye: tablas, invariantes/triggers, índices, esquema privado anti-recursión,
-- políticas RLS endurecidas (TO authenticated + (select auth.uid())), bucket Storage privado.

-- Extensiones necesarias
create extension if not exists "pgcrypto";
create extension if not exists "pg_cron";

-- Esquema privado no expuesto por Data API para helpers SECURITY DEFINER
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- 1. Perfiles (incluye racha global)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  avatar_url text,
  timezone text not null default 'America/Caracas',
  theme_preference text not null default 'system' check (theme_preference in ('light', 'dark', 'system')),
  email_fallback_enabled boolean not null default true,
  current_streak int not null default 0 check (current_streak >= 0),
  best_streak int not null default 0 check (best_streak >= 0),
  last_streak_date date,
  fcm_token text,
  created_at timestamptz not null default now()
);

-- 2. Grupos (máx. 5 miembros por grupo, máx. 3 grupos por usuario)
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- 3. Hábitos (privados máx. 3 por usuario, o grupales por consenso total)
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  group_id uuid references public.groups(id) on delete cascade,
  is_private boolean not null default false,
  title text not null,
  description text,
  scheduled_time time not null,
  days_of_week smallint[] not null default '{0,1,2,3,4,5,6}',
  approval_status text not null default 'ACTIVE' check (approval_status in ('PENDING_APPROVAL', 'ACTIVE', 'REJECTED')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint chk_privacy_group check (
    (is_private = true and group_id is null and approval_status = 'ACTIVE') or
    (is_private = false and group_id is not null)
  )
);

-- 3.1 Aprobación unánime de hábitos grupales
create table public.habit_approvals (
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  decision text not null check (decision in ('APPROVED', 'REJECTED')),
  decided_at timestamptz not null default now(),
  primary key (habit_id, user_id)
);

-- 4. Instancias diarias de hábitos (Logs / Evidencias / Fallos)
create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  group_id uuid references public.groups(id) on delete cascade,
  is_private boolean not null default false,
  log_date date not null,
  scheduled_at timestamptz not null,
  deadline_at timestamptz not null, -- scheduled_at + 120 min (o +150 min si snoozed)
  status text not null default 'PENDING' check (status in ('PENDING', 'SNOOZED', 'COMPLETED', 'FAILED')),
  snoozed_at timestamptz,
  completed_at timestamptz,
  voting_expires_at timestamptz, -- completed_at + 12 horas para hábitos grupales
  delay_minutes int not null default 0,
  photo_path text,
  photo_captured_at timestamptz,
  proof_source text check (proof_source in ('live_camera', 'recent_screenshot')),
  failure_reason text check (failure_reason in ('timeout', 'peer_rejected')),
  created_at timestamptz not null default now(),
  unique (habit_id, user_id, log_date)
);

-- 5. Votación de evidencia en hábitos grupales (máx. 12h desde completed_at)
create table public.evidence_votes (
  log_id uuid not null references public.habit_logs(id) on delete cascade,
  voter_id uuid not null references public.profiles(id) on delete cascade,
  vote text not null check (vote in ('VALID', 'REJECT')),
  created_at timestamptz not null default now(),
  primary key (log_id, voter_id)
);

-- 6. Registro de notificaciones (campanita in-place + descarte temporal de propuestas)
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('PROPOSAL', 'SNOOZE', 'FAIL', 'VOTE', 'SYSTEM')),
  title text not null,
  body text not null,
  group_id uuid references public.groups(id) on delete cascade,
  habit_id uuid references public.habits(id) on delete cascade,
  log_id uuid references public.habit_logs(id) on delete cascade,
  is_read boolean not null default false,
  dismissed_from_home boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Índices (FKs, predicados RLS y jobs periódicos pg_cron)
-- ============================================================================
create index idx_groups_created_by on public.groups (created_by);
create index idx_group_members_user_id on public.group_members (user_id);
create index idx_habits_owner_id on public.habits (owner_id);
create index idx_habits_group_id on public.habits (group_id) where group_id is not null;
create index idx_habit_approvals_user_id on public.habit_approvals (user_id);
create index idx_habit_logs_user_date on public.habit_logs (user_id, log_date desc);
create index idx_habit_logs_group_date on public.habit_logs (group_id, log_date desc) where group_id is not null;
create index idx_habit_logs_overdue on public.habit_logs (deadline_at) where status in ('PENDING', 'SNOOZED');
create index idx_evidence_votes_voter_id on public.evidence_votes (voter_id);
create index idx_notifications_user_created on public.notifications (user_id, created_at desc);
create index idx_notifications_group_id on public.notifications (group_id) where group_id is not null;
create index idx_notifications_habit_id on public.notifications (habit_id) where habit_id is not null;
create index idx_notifications_log_id on public.notifications (log_id) where log_id is not null;

-- ============================================================================
-- Helpers seguros en esquema `private` (evitan recursión RLS)
-- ============================================================================
create or replace function private.is_group_member(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = target_group_id
      and gm.user_id = (select auth.uid())
  );
$$;

create or replace function private.shares_group_with(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members mine
    join public.group_members theirs on mine.group_id = theirs.group_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = target_user_id
  );
$$;

revoke execute on function private.is_group_member(uuid) from public;
grant execute on function private.is_group_member(uuid) to authenticated;

revoke execute on function private.shares_group_with(uuid) from public;
grant execute on function private.shares_group_with(uuid) to authenticated;

-- Helper para crear perfil automáticamente tras registro en Supabase Auth
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

-- ============================================================================
-- Triggers de invariantes de negocio
-- ============================================================================
create or replace function public.enforce_group_limits()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  user_group_count int;
  group_member_count int;
begin
  select count(*) into user_group_count
  from public.group_members
  where user_id = new.user_id;

  if user_group_count >= 3 then
    raise exception 'MAX_GROUPS_REACHED: Un usuario puede pertenecer a máximo 3 grupos.';
  end if;

  select count(*) into group_member_count
  from public.group_members
  where group_id = new.group_id;

  if group_member_count >= 5 then
    raise exception 'GROUP_FULL: Un grupo puede tener máximo 5 personas.';
  end if;

  return new;
end;
$$;

create trigger trg_enforce_group_limits
before insert on public.group_members
for each row execute function public.enforce_group_limits();

create or replace function public.enforce_private_habit_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  private_count int;
begin
  if new.is_private = true and new.active = true then
    select count(*) into private_count
    from public.habits
    where owner_id = new.owner_id
      and is_private = true
      and active = true
      and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);

    if private_count >= 3 then
      raise exception 'MAX_PRIVATE_HABITS: Máximo 3 hábitos privados activos por usuario.';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_enforce_private_habit_limit
before insert or update on public.habits
for each row execute function public.enforce_private_habit_limit();

-- Auto-agregar al creador del grupo como owner
create or replace function public.add_group_creator_as_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or new.created_by <> (select auth.uid()) then
    raise exception 'UNAUTHORIZED_GROUP_CREATOR';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

revoke execute on function public.add_group_creator_as_owner() from public;
grant execute on function public.add_group_creator_as_owner() to authenticated;

create trigger trg_add_group_creator_as_owner
after insert on public.groups
for each row execute function public.add_group_creator_as_owner();

-- ============================================================================
-- Habilitar RLS en todas las tablas públicas
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.habits enable row level security;
alter table public.habit_approvals enable row level security;
alter table public.habit_logs enable row level security;
alter table public.evidence_votes enable row level security;
alter table public.notifications enable row level security;

-- Revocar acceso por defecto a anon y asegurar authenticated
revoke all on public.profiles, public.groups, public.group_members, public.habits,
  public.habit_approvals, public.habit_logs, public.evidence_votes, public.notifications
from anon;

grant select, insert, update, delete on public.profiles, public.groups, public.group_members,
  public.habits, public.habit_approvals, public.habit_logs, public.evidence_votes, public.notifications
to authenticated;

-- ----------------------------------------------------------------------------
-- Políticas: profiles
-- ----------------------------------------------------------------------------
create policy "profiles_select_own_or_teammates"
on public.profiles for select
to authenticated
using (
  id = (select auth.uid())
  or private.shares_group_with(id)
);

create policy "profiles_update_own"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- Políticas: groups
-- ----------------------------------------------------------------------------
create policy "groups_select_member_or_creator"
on public.groups for select
to authenticated
using (
  created_by = (select auth.uid())
  or private.is_group_member(id)
);

create policy "groups_insert_own"
on public.groups for insert
to authenticated
with check (created_by = (select auth.uid()));

create policy "groups_update_owner"
on public.groups for update
to authenticated
using (created_by = (select auth.uid()))
with check (created_by = (select auth.uid()));

create policy "groups_delete_owner"
on public.groups for delete
to authenticated
using (created_by = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- Políticas: group_members
-- ----------------------------------------------------------------------------
create policy "group_members_select_same_group"
on public.group_members for select
to authenticated
using (private.is_group_member(group_id));

create policy "group_members_delete_self_or_owner"
on public.group_members for delete
to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.groups g
    where g.id = group_members.group_id
      and g.created_by = (select auth.uid())
  )
);

-- ----------------------------------------------------------------------------
-- Políticas: habits
-- ----------------------------------------------------------------------------
create policy "habits_select_private_or_group"
on public.habits for select
to authenticated
using (
  (is_private = true and owner_id = (select auth.uid()))
  or (is_private = false and private.is_group_member(group_id))
);

create policy "habits_insert_private_or_group_member"
on public.habits for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and (
    (is_private = true and group_id is null and approval_status = 'ACTIVE')
    or (is_private = false and private.is_group_member(group_id) and approval_status = 'PENDING_APPROVAL')
  )
);

create policy "habits_update_owner_private_or_group"
on public.habits for update
to authenticated
using (
  (is_private = true and owner_id = (select auth.uid()))
  or (is_private = false and owner_id = (select auth.uid()) and private.is_group_member(group_id))
)
with check (
  (is_private = true and owner_id = (select auth.uid()))
  or (is_private = false and owner_id = (select auth.uid()) and private.is_group_member(group_id))
);

create policy "habits_delete_owner"
on public.habits for delete
to authenticated
using (owner_id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- Políticas: habit_approvals
-- ----------------------------------------------------------------------------
create policy "habit_approvals_select_group_member"
on public.habit_approvals for select
to authenticated
using (
  exists (
    select 1 from public.habits h
    where h.id = habit_approvals.habit_id
      and h.is_private = false
      and private.is_group_member(h.group_id)
  )
);

create policy "habit_approvals_insert_own"
on public.habit_approvals for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.habits h
    where h.id = habit_approvals.habit_id
      and h.is_private = false
      and private.is_group_member(h.group_id)
  )
);

create policy "habit_approvals_update_own"
on public.habit_approvals for update
to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.habits h
    where h.id = habit_approvals.habit_id
      and h.is_private = false
      and private.is_group_member(h.group_id)
  )
);

-- ----------------------------------------------------------------------------
-- Políticas: habit_logs
-- ----------------------------------------------------------------------------
create policy "habit_logs_select_private_or_group"
on public.habit_logs for select
to authenticated
using (
  (is_private = true and user_id = (select auth.uid()))
  or (is_private = false and private.is_group_member(group_id))
);

create policy "habit_logs_insert_own"
on public.habit_logs for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and (
    (is_private = true and group_id is null)
    or (is_private = false and private.is_group_member(group_id))
  )
);

create policy "habit_logs_update_own"
on public.habit_logs for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- Políticas: evidence_votes (solo otros miembros del grupo y dentro de 12h)
-- ----------------------------------------------------------------------------
create policy "evidence_votes_select_group_member"
on public.evidence_votes for select
to authenticated
using (
  exists (
    select 1 from public.habit_logs hl
    where hl.id = evidence_votes.log_id
      and hl.is_private = false
      and private.is_group_member(hl.group_id)
  )
);

create policy "evidence_votes_insert_valid_voter"
on public.evidence_votes for insert
to authenticated
with check (
  voter_id = (select auth.uid())
  and exists (
    select 1 from public.habit_logs hl
    where hl.id = evidence_votes.log_id
      and hl.is_private = false
      and hl.user_id <> (select auth.uid())
      and hl.status = 'COMPLETED'
      and (hl.voting_expires_at is null or now() <= hl.voting_expires_at)
      and private.is_group_member(hl.group_id)
  )
);

create policy "evidence_votes_update_own_within_window"
on public.evidence_votes for update
to authenticated
using (voter_id = (select auth.uid()))
with check (
  voter_id = (select auth.uid())
  and exists (
    select 1 from public.habit_logs hl
    where hl.id = evidence_votes.log_id
      and hl.is_private = false
      and hl.user_id <> (select auth.uid())
      and (hl.voting_expires_at is null or now() <= hl.voting_expires_at)
      and private.is_group_member(hl.group_id)
  )
);

-- ----------------------------------------------------------------------------
-- Políticas: notifications (propias del usuario)
-- ----------------------------------------------------------------------------
create policy "notifications_select_own"
on public.notifications for select
to authenticated
using (user_id = (select auth.uid()));

create policy "notifications_update_own"
on public.notifications for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "notifications_delete_own"
on public.notifications for delete
to authenticated
using (user_id = (select auth.uid()));

-- ============================================================================
-- Storage: bucket privado `habit-proofs`
-- Rutas: private/{user_id}/{log_id}.webp | group/{group_id}/{user_id}/{log_id}.webp
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'habit-proofs',
  'habit-proofs',
  false,
  5242880,
  array['image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/webp'];

create policy "habit_proofs_select"
on storage.objects for select
to authenticated
using (
  bucket_id = 'habit-proofs'
  and (
    (
      (storage.foldername(name))[1] = 'private'
      and (storage.foldername(name))[2] = (select auth.uid())::text
    )
    or (
      (storage.foldername(name))[1] = 'group'
      and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
      and private.is_group_member(((storage.foldername(name))[2])::uuid)
    )
  )
);

create policy "habit_proofs_insert"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'habit-proofs'
  and (
    (
      (storage.foldername(name))[1] = 'private'
      and (storage.foldername(name))[2] = (select auth.uid())::text
    )
    or (
      (storage.foldername(name))[1] = 'group'
      and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
      and (storage.foldername(name))[3] = (select auth.uid())::text
      and private.is_group_member(((storage.foldername(name))[2])::uuid)
    )
  )
);

create policy "habit_proofs_update"
on storage.objects for update
to authenticated
using (
  bucket_id = 'habit-proofs'
  and (
    (
      (storage.foldername(name))[1] = 'private'
      and (storage.foldername(name))[2] = (select auth.uid())::text
    )
    or (
      (storage.foldername(name))[1] = 'group'
      and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
      and (storage.foldername(name))[3] = (select auth.uid())::text
      and private.is_group_member(((storage.foldername(name))[2])::uuid)
    )
  )
)
with check (
  bucket_id = 'habit-proofs'
  and (
    (
      (storage.foldername(name))[1] = 'private'
      and (storage.foldername(name))[2] = (select auth.uid())::text
    )
    or (
      (storage.foldername(name))[1] = 'group'
      and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
      and (storage.foldername(name))[3] = (select auth.uid())::text
      and private.is_group_member(((storage.foldername(name))[2])::uuid)
    )
  )
);

create policy "habit_proofs_delete"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'habit-proofs'
  and (
    (
      (storage.foldername(name))[1] = 'private'
      and (storage.foldername(name))[2] = (select auth.uid())::text
    )
    or (
      (storage.foldername(name))[1] = 'group'
      and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
      and (storage.foldername(name))[3] = (select auth.uid())::text
      and private.is_group_member(((storage.foldername(name))[2])::uuid)
    )
  )
);
