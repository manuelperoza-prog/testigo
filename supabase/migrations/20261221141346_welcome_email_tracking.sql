-- Testigo — 0006_welcome_email_tracking.sql
-- Agrega tracking de envío del correo de bienvenida tras iniciar sesión.

alter table public.profiles
  add column if not exists welcome_email_sent_at timestamptz;
