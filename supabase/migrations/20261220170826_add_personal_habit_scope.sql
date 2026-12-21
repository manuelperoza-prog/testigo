-- Testigo — 0003_add_personal_habit_scope.sql
-- Introduce la distinción explícita entre los 3 tipos de hábito:
--   1. PRIVATE  (máx. 3 activos/usuario, 100% invisibles para otros)
--   2. PERSONAL (solo los cumples tú, sin límite de 3, sin consenso, visibles para un grupo o todos tus amigos)
--   3. GROUP    (compartidos por todo el grupo, requieren consenso unánime en habit_approvals)

-- 1. Agregar habit_scope a habits y habit_logs
alter table public.habits
  add column habit_scope text not null default 'GROUP'
    check (habit_scope in ('PRIVATE', 'PERSONAL', 'GROUP'));

update public.habits
set habit_scope = case
  when is_private = true then 'PRIVATE'
  else 'GROUP'
end;

alter table public.habits drop constraint chk_privacy_group;
alter table public.habits add constraint chk_habit_scope check (
  (habit_scope = 'PRIVATE'  and is_private = true  and group_id is null     and approval_status = 'ACTIVE') or
  (habit_scope = 'PERSONAL' and is_private = false and approval_status = 'ACTIVE') or
  (habit_scope = 'GROUP'    and is_private = false and group_id is not null)
);

alter table public.habit_logs
  add column habit_scope text not null default 'GROUP'
    check (habit_scope in ('PRIVATE', 'PERSONAL', 'GROUP'));

update public.habit_logs
set habit_scope = case
  when is_private = true then 'PRIVATE'
  else 'GROUP'
end;

alter table public.habit_logs add constraint chk_log_scope check (
  (habit_scope = 'PRIVATE'  and is_private = true  and group_id is null) or
  (habit_scope = 'PERSONAL' and is_private = false) or
  (habit_scope = 'GROUP'    and is_private = false and group_id is not null)
);

-- 2. Trigger de límite: máx. 3 solo para PRIVATE (PERSONAL no tiene tope)
create or replace function public.enforce_private_habit_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  private_count int;
begin
  if (new.habit_scope = 'PRIVATE' or new.is_private = true) and new.active = true then
    select count(*) into private_count
    from public.habits
    where owner_id = new.owner_id
      and (habit_scope = 'PRIVATE' or is_private = true)
      and active = true
      and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);

    if private_count >= 3 then
      raise exception 'MAX_PRIVATE_HABITS: Máximo 3 hábitos privados activos por usuario.';
    end if;
  end if;
  return new;
end;
$$;

-- 3. Actualizar políticas RLS de habits
drop policy if exists "habits_select_private_or_group" on public.habits;
create policy "habits_select_by_scope"
on public.habits for select to authenticated
using (
  (habit_scope = 'PRIVATE' and owner_id = (select auth.uid()))
  or (
    habit_scope = 'PERSONAL'
    and (
      owner_id = (select auth.uid())
      or (group_id is not null and private.is_group_member(group_id))
      or (group_id is null and private.shares_group_with(owner_id))
    )
  )
  or (habit_scope = 'GROUP' and private.is_group_member(group_id))
);

drop policy if exists "habits_insert_private_or_group_member" on public.habits;
create policy "habits_insert_by_scope"
on public.habits for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and (
    (habit_scope = 'PRIVATE' and is_private = true and group_id is null and approval_status = 'ACTIVE')
    or (
      habit_scope = 'PERSONAL'
      and is_private = false
      and approval_status = 'ACTIVE'
      and (group_id is null or private.is_group_member(group_id))
    )
    or (
      habit_scope = 'GROUP'
      and is_private = false
      and group_id is not null
      and private.is_group_member(group_id)
      and approval_status = 'PENDING_APPROVAL'
    )
  )
);

drop policy if exists "habits_update_owner_private_or_group" on public.habits;
create policy "habits_update_by_scope"
on public.habits for update to authenticated
using (
  owner_id = (select auth.uid())
  and (group_id is null or private.is_group_member(group_id))
)
with check (
  owner_id = (select auth.uid())
  and (
    (habit_scope = 'PRIVATE' and is_private = true and group_id is null and approval_status = 'ACTIVE')
    or (
      habit_scope = 'PERSONAL'
      and is_private = false
      and approval_status = 'ACTIVE'
      and (group_id is null or private.is_group_member(group_id))
    )
    or (
      habit_scope = 'GROUP'
      and is_private = false
      and group_id is not null
      and private.is_group_member(group_id)
    )
  )
);

-- 4. Restringir habit_approvals solo a hábitos GROUP
drop policy if exists "habit_approvals_select_group_member" on public.habit_approvals;
create policy "habit_approvals_select_group_member"
on public.habit_approvals for select to authenticated
using (
  exists (
    select 1 from public.habits h
    where h.id = habit_approvals.habit_id
      and h.habit_scope = 'GROUP'
      and private.is_group_member(h.group_id)
  )
);

drop policy if exists "habit_approvals_insert_own" on public.habit_approvals;
create policy "habit_approvals_insert_own"
on public.habit_approvals for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.habits h
    where h.id = habit_approvals.habit_id
      and h.habit_scope = 'GROUP'
      and private.is_group_member(h.group_id)
  )
);

drop policy if exists "habit_approvals_update_own" on public.habit_approvals;
create policy "habit_approvals_update_own"
on public.habit_approvals for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.habits h
    where h.id = habit_approvals.habit_id
      and h.habit_scope = 'GROUP'
      and private.is_group_member(h.group_id)
  )
);

-- 5. Actualizar políticas RLS de habit_logs
drop policy if exists "habit_logs_select_private_or_group" on public.habit_logs;
create policy "habit_logs_select_by_scope"
on public.habit_logs for select to authenticated
using (
  (habit_scope = 'PRIVATE' and user_id = (select auth.uid()))
  or (
    habit_scope = 'PERSONAL'
    and (
      user_id = (select auth.uid())
      or (group_id is not null and private.is_group_member(group_id))
      or (group_id is null and private.shares_group_with(user_id))
    )
  )
  or (habit_scope = 'GROUP' and private.is_group_member(group_id))
);

drop policy if exists "habit_logs_insert_own" on public.habit_logs;
create policy "habit_logs_insert_own"
on public.habit_logs for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (
    (habit_scope = 'PRIVATE' and is_private = true and group_id is null)
    or (habit_scope = 'PERSONAL' and is_private = false and (group_id is null or private.is_group_member(group_id)))
    or (habit_scope = 'GROUP' and is_private = false and group_id is not null and private.is_group_member(group_id))
  )
);

-- 6. Actualizar políticas RLS de evidence_votes (aplica a PERSONAL y GROUP, nunca PRIVATE)
drop policy if exists "evidence_votes_select_group_member" on public.evidence_votes;
create policy "evidence_votes_select_by_scope"
on public.evidence_votes for select to authenticated
using (
  exists (
    select 1 from public.habit_logs hl
    where hl.id = evidence_votes.log_id
      and hl.habit_scope in ('PERSONAL', 'GROUP')
      and (
        hl.user_id = (select auth.uid())
        or (hl.group_id is not null and private.is_group_member(hl.group_id))
        or (hl.group_id is null and private.shares_group_with(hl.user_id))
      )
  )
);

drop policy if exists "evidence_votes_insert_valid_voter" on public.evidence_votes;
create policy "evidence_votes_insert_valid_voter"
on public.evidence_votes for insert to authenticated
with check (
  voter_id = (select auth.uid())
  and exists (
    select 1 from public.habit_logs hl
    where hl.id = evidence_votes.log_id
      and hl.habit_scope in ('PERSONAL', 'GROUP')
      and hl.user_id <> (select auth.uid())
      and hl.status = 'COMPLETED'
      and (hl.voting_expires_at is null or now() <= hl.voting_expires_at)
      and (
        (hl.group_id is not null and private.is_group_member(hl.group_id))
        or (hl.group_id is null and private.shares_group_with(hl.user_id))
      )
  )
);

drop policy if exists "evidence_votes_update_own_within_window" on public.evidence_votes;
create policy "evidence_votes_update_own_within_window"
on public.evidence_votes for update to authenticated
using (voter_id = (select auth.uid()))
with check (
  voter_id = (select auth.uid())
  and exists (
    select 1 from public.habit_logs hl
    where hl.id = evidence_votes.log_id
      and hl.habit_scope in ('PERSONAL', 'GROUP')
      and hl.user_id <> (select auth.uid())
      and (hl.voting_expires_at is null or now() <= hl.voting_expires_at)
      and (
        (hl.group_id is not null and private.is_group_member(hl.group_id))
        or (hl.group_id is null and private.shares_group_with(hl.user_id))
      )
  )
);

-- 7. Actualizar Storage policies para soportar personal/{user_id}/{log_id}.webp
drop policy if exists "habit_proofs_select" on storage.objects;
create policy "habit_proofs_select"
on storage.objects for select to authenticated
using (
  bucket_id = 'habit-proofs'
  and (
    ((storage.foldername(name))[1] = 'private' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or (
      (storage.foldername(name))[1] = 'personal'
      and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
      and (
        (storage.foldername(name))[2] = (select auth.uid())::text
        or private.shares_group_with(((storage.foldername(name))[2])::uuid)
      )
    )
    or ((storage.foldername(name))[1] = 'group' and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$' and private.is_group_member(((storage.foldername(name))[2])::uuid))
  )
);

drop policy if exists "habit_proofs_insert" on storage.objects;
create policy "habit_proofs_insert"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'habit-proofs'
  and (
    ((storage.foldername(name))[1] = 'private' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or ((storage.foldername(name))[1] = 'personal' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or ((storage.foldername(name))[1] = 'group' and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$' and (storage.foldername(name))[3] = (select auth.uid())::text and private.is_group_member(((storage.foldername(name))[2])::uuid))
  )
);

drop policy if exists "habit_proofs_update" on storage.objects;
create policy "habit_proofs_update"
on storage.objects for update to authenticated
using (
  bucket_id = 'habit-proofs'
  and (
    ((storage.foldername(name))[1] = 'private' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or ((storage.foldername(name))[1] = 'personal' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or ((storage.foldername(name))[1] = 'group' and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$' and (storage.foldername(name))[3] = (select auth.uid())::text and private.is_group_member(((storage.foldername(name))[2])::uuid))
  )
)
with check (
  bucket_id = 'habit-proofs'
  and (
    ((storage.foldername(name))[1] = 'private' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or ((storage.foldername(name))[1] = 'personal' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or ((storage.foldername(name))[1] = 'group' and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$' and (storage.foldername(name))[3] = (select auth.uid())::text and private.is_group_member(((storage.foldername(name))[2])::uuid))
  )
);

drop policy if exists "habit_proofs_delete" on storage.objects;
create policy "habit_proofs_delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'habit-proofs'
  and (
    ((storage.foldername(name))[1] = 'private' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or ((storage.foldername(name))[1] = 'personal' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or ((storage.foldername(name))[1] = 'group' and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$' and (storage.foldername(name))[3] = (select auth.uid())::text and private.is_group_member(((storage.foldername(name))[2])::uuid))
  )
);
