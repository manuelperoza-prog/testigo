-- Testigo — 0004_group_proposal_trigger.sql
-- Automatiza la creación de la aprobación inicial del creador y las notificaciones
-- PROPOSAL para los demás miembros cuando se propone un hábito grupal (habit_scope = 'GROUP').

create or replace function private.handle_group_habit_proposed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  member_count int;
  proposer_name text;
  group_name text;
begin
  if new.habit_scope <> 'GROUP' or new.group_id is null then
    return new;
  end if;

  -- Voto automático de aprobación del creador
  insert into public.habit_approvals (habit_id, user_id, decision)
  values (new.id, new.owner_id, 'APPROVED')
  on conflict (habit_id, user_id) do nothing;

  select count(*) into member_count
  from public.group_members
  where group_id = new.group_id;

  -- Si el creador es el único miembro del grupo, se activa de inmediato
  if member_count <= 1 then
    update public.habits
    set approval_status = 'ACTIVE'
    where id = new.id;
    return new;
  end if;

  select display_name into proposer_name
  from public.profiles
  where id = new.owner_id;

  select name into group_name
  from public.groups
  where id = new.group_id;

  -- Notificar a los demás miembros del grupo (aparece en Hoy y en la campanita)
  insert into public.notifications (user_id, kind, title, body, group_id, habit_id)
  select
    gm.user_id,
    'PROPOSAL',
    'Propuesta: ' || new.title,
    coalesce(proposer_name, 'Un miembro') || ' propuso este hábito en ' || coalesce(group_name, 'tu grupo') || ' (' || to_char(new.scheduled_time, 'HH24:MI') || '). Requiere consenso total.',
    new.group_id,
    new.id
  from public.group_members gm
  where gm.group_id = new.group_id
    and gm.user_id <> new.owner_id;

  return new;
end;
$$;

revoke all on function private.handle_group_habit_proposed() from public, anon, authenticated;

drop trigger if exists trg_handle_group_habit_proposed on public.habits;
create trigger trg_handle_group_habit_proposed
after insert on public.habits
for each row execute function private.handle_group_habit_proposed();
