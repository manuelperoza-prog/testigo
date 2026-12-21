-- Testigo — 20261221151507_habit_log_caption.sql
-- Permite adjuntar un mensaje opcional al subir la evidencia fotográfica.

alter table public.habit_logs
  add column if not exists caption text;
