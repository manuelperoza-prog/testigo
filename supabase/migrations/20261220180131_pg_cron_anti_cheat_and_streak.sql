-- Testigo — 0005_pg_cron_anti_cheat_and_streak.sql
-- Motor anti-evasión dentro de Postgres ejecutado cada 5 min vía pg_cron:
--   1. Genera habit_logs diarios faltantes para hábitos ACTIVE según profiles.timezone y days_of_week
--      (PRIVATE y PERSONAL -> solo owner_id; GROUP -> todos los miembros del grupo).
--   2. Marca como FAILED (timeout) todo log PENDING/SNOOZED con deadline_at <= now(),
--      reinicia la racha global (profiles.current_streak = 0) y crea notificaciones FAIL.
--   3. Consolida la racha global diaria cuando el usuario completa todos sus hábitos del día.

create or replace function private.run_overdue_and_daily_sync()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  failed_rec record;
  streak_rec record;
begin
  -- 1A. Generar instancias diarias faltantes para hábitos PRIVATE y PERSONAL (solo owner_id)
  insert into public.habit_logs (
    habit_id, user_id, group_id, habit_scope, is_private,
    log_date, scheduled_at, deadline_at, status
  )
  select
    h.id,
    h.owner_id,
    h.group_id,
    h.habit_scope,
    h.is_private,
    (now() at time zone coalesce(p.timezone, 'America/Caracas'))::date,
    (((now() at time zone coalesce(p.timezone, 'America/Caracas'))::date + h.scheduled_time) at time zone coalesce(p.timezone, 'America/Caracas')),
    (((now() at time zone coalesce(p.timezone, 'America/Caracas'))::date + h.scheduled_time) at time zone coalesce(p.timezone, 'America/Caracas')) + interval '120 minutes',
    'PENDING'
  from public.habits h
  join public.profiles p on p.id = h.owner_id
  where h.active = true
    and h.approval_status = 'ACTIVE'
    and h.habit_scope in ('PRIVATE', 'PERSONAL')
    and extract(dow from (now() at time zone coalesce(p.timezone, 'America/Caracas')))::smallint = any(h.days_of_week)
  on conflict (habit_id, user_id, log_date) do nothing;

  -- 1B. Generar instancias diarias faltantes para hábitos GROUP (todos los miembros del grupo)
  insert into public.habit_logs (
    habit_id, user_id, group_id, habit_scope, is_private,
    log_date, scheduled_at, deadline_at, status
  )
  select
    h.id,
    gm.user_id,
    h.group_id,
    'GROUP',
    false,
    (now() at time zone coalesce(p.timezone, 'America/Caracas'))::date,
    (((now() at time zone coalesce(p.timezone, 'America/Caracas'))::date + h.scheduled_time) at time zone coalesce(p.timezone, 'America/Caracas')),
    (((now() at time zone coalesce(p.timezone, 'America/Caracas'))::date + h.scheduled_time) at time zone coalesce(p.timezone, 'America/Caracas')) + interval '120 minutes',
    'PENDING'
  from public.habits h
  join public.group_members gm on gm.group_id = h.group_id
  join public.profiles p on p.id = gm.user_id
  where h.active = true
    and h.approval_status = 'ACTIVE'
    and h.habit_scope = 'GROUP'
    and extract(dow from (now() at time zone coalesce(p.timezone, 'America/Caracas')))::smallint = any(h.days_of_week)
  on conflict (habit_id, user_id, log_date) do nothing;

  -- 2. Evaluar vencidos (anti-trampa) -> FAILED + racha 0 + notificaciones FAIL
  for failed_rec in
    update public.habit_logs hl
    set status = 'FAILED',
        failure_reason = 'timeout'
    where hl.status in ('PENDING', 'SNOOZED')
      and hl.deadline_at <= now()
    returning hl.id, hl.habit_id, hl.user_id, hl.group_id, hl.habit_scope
  loop
    update public.profiles
    set current_streak = 0
    where id = failed_rec.user_id;

    -- Notificar al dueño
    insert into public.notifications (user_id, kind, title, body, group_id, habit_id, log_id)
    select
      failed_rec.user_id,
      'FAIL',
      'Fallaste: ' || h.title,
      'Sin evidencia válida tras el límite máximo (+2h 30m). Tu racha global volvió a 0.',
      failed_rec.group_id,
      failed_rec.habit_id,
      failed_rec.id
    from public.habits h
    where h.id = failed_rec.habit_id;

    -- Notificar a compañeros/amigos solo si no es PRIVATE
    if failed_rec.habit_scope <> 'PRIVATE' then
      insert into public.notifications (user_id, kind, title, body, group_id, habit_id, log_id)
      select distinct
        peer_id,
        'FAIL',
        p.display_name || ' falló: ' || h.title,
        'Sin evidencia válida tras el límite máximo (+2h 30m). Racha global reiniciada a 0.',
        failed_rec.group_id,
        failed_rec.habit_id,
        failed_rec.id
      from public.habits h
      join public.profiles p on p.id = failed_rec.user_id
      cross join lateral (
        select gm.user_id as peer_id
        from public.group_members gm
        where (failed_rec.group_id is not null and gm.group_id = failed_rec.group_id)
           or (failed_rec.group_id is null and gm.group_id in (
                select mine.group_id from public.group_members mine where mine.user_id = failed_rec.user_id
              ))
      ) peers
      where h.id = failed_rec.habit_id
        and peer_id <> failed_rec.user_id;
    end if;
  end loop;

  -- 3. Consolidar racha global para usuarios que completaron todos sus hábitos del día local
  for streak_rec in
    select
      p.id as user_id,
      (now() at time zone coalesce(p.timezone, 'America/Caracas'))::date as local_today
    from public.profiles p
    where (p.last_streak_date is null or p.last_streak_date < (now() at time zone coalesce(p.timezone, 'America/Caracas'))::date)
      and exists (
        select 1 from public.habit_logs hl
        where hl.user_id = p.id
          and hl.log_date = (now() at time zone coalesce(p.timezone, 'America/Caracas'))::date
      )
      and not exists (
        select 1 from public.habit_logs hl
        where hl.user_id = p.id
          and hl.log_date = (now() at time zone coalesce(p.timezone, 'America/Caracas'))::date
          and hl.status <> 'COMPLETED'
      )
  loop
    update public.profiles
    set current_streak = current_streak + 1,
        best_streak = greatest(best_streak, current_streak + 1),
        last_streak_date = streak_rec.local_today
    where id = streak_rec.user_id;
  end loop;
end;
$$;

revoke all on function private.run_overdue_and_daily_sync() from public, anon, authenticated;

-- Programar job pg_cron cada 5 minutos (reemplazando si ya existía)
do $$
begin
  if exists (select 1 from cron.job where jobname = 'testigo-evaluate-overdue-5m') then
    perform cron.unschedule('testigo-evaluate-overdue-5m');
  end if;
end $$;

select cron.schedule(
  'testigo-evaluate-overdue-5m',
  '*/5 * * * *',
  $$select private.run_overdue_and_daily_sync();$$
);
