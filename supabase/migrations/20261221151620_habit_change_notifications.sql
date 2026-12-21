-- Testigo — 20261221151620_habit_change_notifications.sql
-- Genera notificaciones HABIT_CHANGE al modificar o eliminar un hábito para mostrarlas en Fotos.

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('PROPOSAL', 'SNOOZE', 'FAIL', 'VOTE', 'SYSTEM', 'HABIT_CHANGE'));

create or replace function private.notify_habit_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid;
  actor_name text;
  scope_val text;
  grp_id uuid;
  changes text[] := '{}';
  notif_title text;
  notif_body text;
  target_habit_id uuid;
begin
  if tg_op = 'UPDATE' then
    if new.title = old.title
       and new.description is not distinct from old.description
       and new.scheduled_time = old.scheduled_time
       and new.days_of_week = old.days_of_week
       and new.active = old.active then
      return new;
    end if;

    actor_id := new.owner_id;
    scope_val := new.habit_scope;
    grp_id := new.group_id;
    target_habit_id := new.id;

    if new.title <> old.title then
      changes := array_append(changes, 'nombre "' || old.title || '" → "' || new.title || '"');
    end if;
    if new.scheduled_time <> old.scheduled_time then
      changes := array_append(changes, 'hora ' || to_char(old.scheduled_time, 'HH24:MI') || ' → ' || to_char(new.scheduled_time, 'HH24:MI'));
    end if;
    if new.days_of_week <> old.days_of_week then
      changes := array_append(changes, 'días actualizados');
    end if;
    if new.active <> old.active then
      changes := array_append(changes, case when new.active then 'reactivado' else 'pausado' end);
    end if;
    if new.description is distinct from old.description then
      changes := array_append(changes, 'descripción actualizada');
    end if;

    select coalesce(display_name, 'Un miembro') into actor_name
    from public.profiles where id = actor_id;

    notif_title := actor_name || ' modificó: ' || new.title;
    notif_body := array_to_string(changes, ' · ');
  elsif tg_op = 'DELETE' then
    actor_id := old.owner_id;
    scope_val := old.habit_scope;
    grp_id := old.group_id;
    target_habit_id := null;

    select coalesce(display_name, 'Un miembro') into actor_name
    from public.profiles where id = actor_id;

    notif_title := actor_name || ' eliminó: ' || old.title;
    notif_body := 'Hábito eliminado (' || to_char(old.scheduled_time, 'HH24:MI') || ').';
  else
    return null;
  end if;

  if scope_val = 'PRIVATE' then
    insert into public.notifications (user_id, kind, title, body, group_id, habit_id)
    values (actor_id, 'HABIT_CHANGE', notif_title, notif_body, null, target_habit_id);
  else
    insert into public.notifications (user_id, kind, title, body, group_id, habit_id)
    select distinct uid, 'HABIT_CHANGE', notif_title, notif_body, grp_id, target_habit_id
    from (
      select actor_id as uid
      union
      select gm.user_id as uid
      from public.group_members gm
      where (grp_id is not null and gm.group_id = grp_id)
         or (grp_id is null and gm.group_id in (
              select mine.group_id from public.group_members mine where mine.user_id = actor_id
            ))
    ) recipients;
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function private.notify_habit_change() from public, anon, authenticated;

drop trigger if exists trg_notify_habit_updated on public.habits;
create trigger trg_notify_habit_updated
after update on public.habits
for each row execute function private.notify_habit_change();

drop trigger if exists trg_notify_habit_deleted on public.habits;
create trigger trg_notify_habit_deleted
after delete on public.habits
for each row execute function private.notify_habit_change();
