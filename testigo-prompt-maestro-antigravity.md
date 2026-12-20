# Prompt Maestro para Antigravity — Proyecto **Testigo**

> Copia y pega este documento completo (o por fases) en Antigravity para inicializar y construir el MVP de **Testigo**.

---

## 1. Rol y Objetivo del Proyecto

Actúa como un **Staff Mobile & Full-Stack Architect** experto en **React Native (Expo Prebuild / CNG)**, **módulos nativos Android (Kotlin) / iOS (Swift)** y **Supabase**.

Vas a construir **Testigo**, una aplicación móvil multiplataforma de **hábitos invasivos con presión social en grupos pequeños y evidencia fotográfica obligatoria**. La app resuelve la falta de constancia combinando:

1. Alarmas locales imposibles de ignorar con escalado progresivo hasta apertura a pantalla completa (`T+120 min`).
2. Evidencia fotográfica obligatoria (cámara en vivo o captura reciente validada) con **votación comunitaria** para evitar trampas.
3. Feed visual tipo "Instagram de hábitos" donde también se publican **tarjetas grandes de FALLO** cuando un miembro incumple.

---

## 2. Stack Tecnológico Cerrado (No Cambiar)

| Capa | Tecnología | Notas obligatorias |
| :--- | :--- | :--- |
| **App Móvil** | React Native + TypeScript + **Expo Prebuild (CNG / Development Build)** | **NO usar Expo Go**; se requieren módulos nativos reales. |
| **Navegación y UI** | Expo Router (4 tabs) + NativeWind (Tailwind) | Soporte completo para **Tema Claro y Tema Oscuro** persistente. |
| **Motor Invasivo Android** | Módulo nativo Kotlin (Expo Module API) | `AlarmManager` (`SCHEDULE_EXACT_ALARM` / `setAlarmClock`), `USE_FULL_SCREEN_INTENT`, `SYSTEM_ALERT_WINDOW`, `RECEIVE_BOOT_COMPLETED` y Widget con Jetpack Glance. |
| **Motor Invasivo iOS** | Módulo nativo Swift (Expo Module API) | `AlarmKit` (iOS 26+) / notificaciones críticas de alta prioridad + `WidgetKit`. |
| **Cámara y Validación** | `expo-camera`, `expo-image-manipulator`, `expo-media-library` | Compresión en cliente a **WebP (máx. 1080px, calidad 0.75)** antes de subir. Validación de timestamp/EXIF para capturas recientes (`<= 10 min`). |
| **Backend y BD** | **Supabase** (PostgreSQL + RLS + Auth + Storage + Edge Functions + `pg_cron`) | **Sin backend aparte.** Toda la seguridad vive en RLS y Edge Functions. |
| **Push y Email** | Firebase Cloud Messaging (FCM) + **Resend** (desde Edge Functions) | FCM para alertas de grupo en tiempo real; Resend para correos de respaldo ante fallos. |

---

## 3. Reglas de Negocio e Invariantes (Hard Constraints)

Cumple estrictamente estas reglas en **base de datos (triggers/RLS)**, **Edge Functions** y **UI**:

### 3.1 Usuarios, Grupos y Privacidad

* **Autenticación:** Registro e inicio de sesión por correo y contraseña (Supabase Auth). Al registrarse, el usuario inicia solo y ya puede crear hábitos.
* **Límite de grupos:** Un usuario puede pertenecer a un **máximo de 3 grupos**.
* **Límite de miembros:** Cada grupo admite un **máximo de 5 personas**.
* **Invitación:** Al crear un grupo se genera un **código único** alfanumérico de 6–8 caracteres (ej. `TST-8K4P`) para que otros se unan.
* **Hábitos privados (máx. 3 por usuario):**
  * Son **100% invisibles** para todos los demás usuarios (ni nombre, ni progreso, ni fotos en galería).
  * El usuario sí sube su propia foto como registro personal y mantiene su alarma invasiva.
* **Hábitos grupales (compartidos por consenso total):**
  * Pertenecen a **todo el grupo** y **todos los miembros deben estar de acuerdo** antes de activarse. Si alguien no está de acuerdo, para eso existen los hábitos privados/individuales.
  * Al crear un hábito grupal, nace en estado `approval_status = 'PENDING_APPROVAL'` y se registra el voto automático de aprobación del creador en `habit_approvals`. Solo cuando **todos** los miembros actuales del grupo aprueban, pasa a `approval_status = 'ACTIVE'` y empieza a generar instancias diarias y alarmas para todos. Si algún miembro lo rechaza, pasa a `REJECTED` (no se activa).
  * Una vez activo, **todos** los miembros del grupo deben cumplirlo y subir su propia evidencia en cada día programado.
  * Visibles **únicamente** para los miembros del grupo donde fueron creados.
  * En el panel del grupo, los miembros ven el progreso diario en los hábitos del grupo y el avance general de los demás miembros (nunca el detalle de hábitos privados).
* **Amigos:** Se derivan automáticamente de las personas con las que compartes al menos un grupo.
* **Racha global (presión social):**
  * La racha es **global por usuario** (`current_streak`, `best_streak`, `last_streak_date`): sirve para presumir constancia frente al grupo y aumentar la presión social.
  * Si el usuario falla **cualquier** hábito (por timeout o por rechazo de pares), su racha global se reinicia a **`0`**.
  * Los días en los que el usuario no tiene ningún hábito programado mantienen la racha intacta.

### 3.2 Frecuencia y Horarios

* Cada hábito tiene: `title`, `description`, `scheduled_time` (`HH:MM` en hora local), `timezone` (IANA, ej. `America/Caracas`), `days_of_week` (array de enteros `0=Dom..6=Sáb`), `is_private` (`boolean`) y `group_id` (`nullable` si es privado).
* Múltiples comidas o sesiones diarias se crean como hábitos independientes con su propia hora (ej. Desayuno 08:00, Almuerzo 13:00, Cena 19:30).

### 3.3 Cadena de Notificaciones, Escalado y Aplazamiento (Snooze)

Para cada instancia diaria programada a hora `T`:

1. **`T - 15 min`:** Notificación preventiva suave (local).
2. **`T - 5 min`:** Aviso inminente (local).
3. **`T + 0 min`:** Hora exacta del hábito (notificación destacada local).
4. **`T + 30 min`, `T + 60 min`, `T + 90 min`:** Recordatorios locales persistentes cada 30 minutos mientras siga en estado `PENDING`.
5. **`T + 120 min` (Escalado Invasivo):**
   * En Android: abre la Activity de alarma a **pantalla completa** (`USE_FULL_SCREEN_INTENT` en pantalla bloqueada o overlay `SYSTEM_ALERT_WINDOW` si está desbloqueado) con sonido y vibración en bucle.
   * Muestra exactamente dos acciones:
     * **Subir evidencia ahora** (abre cámara / selector validado).
     * **Aplazar (+30 min — Última advertencia):** disponible **1 sola vez** por hábito al día.
   * Si el usuario pulsa **Aplazar**:
     * El estado pasa a `SNOOZED` y el límite se extiende exactamente a **`T + 150 min`**.
     * Se dispara una Edge Function que envía **notificación push (FCM)** a todos los miembros del grupo: *"\[Usuario\] aplazó \[Hábito\]. Le quedan 30 min antes de fallar."*
6. **`T + 150 min` (Fallo Definitivo):**
   * Si llega el límite (o `T + 120` sin aplazar y sin evidencia) sin foto subida, el estado pasa a **`FAILED`**.
   * **Verificación en nube anti-trampa:** un job `pg_cron` en Supabase revisa cada 5 minutos las instancias vencidas; incluso si el usuario apagó el teléfono o desactivó internet, el servidor marca el hábito como `FAILED`.
   * **Consecuencia pública:** se inserta automáticamente un registro de **Tarjeta Grande de FALLO** en el feed de **Fotos** del grupo + push FCM a todo el grupo + correo de respaldo vía Resend.

### 3.4 Evidencia Fotográfica Obligatoria y Votación del Grupo

* **Todo hábito exige evidencia visual** para pasar a `COMPLETED`:
  * **Cámara en vivo** (opción principal), o
  * **Captura de pantalla / foto reciente:** solo se acepta si la fecha de creación del archivo (`creationTime` / EXIF) es `<= 10 minutos` respecto a la hora actual. Si es más antigua o no tiene fecha verificable, la app la rechaza.
* Al subir la foto:
  * Se calcula `delay_minutes` respecto a `T` (ej. `+47 min tarde` o `A tiempo`).
  * Se cancelan inmediatamente todas las alarmas locales pendientes de ese hábito para el día.
* **Generación automática en nube anti-evasión (`pg_cron`):**
  * Un job `pg_cron` en Supabase (vía `generate-daily-habit-logs` o SQL programado) crea automáticamente cada día las instancias `habit_logs` pendientes para todo hábito activo (`approval_status = 'ACTIVE'`) — uno por usuario dueño en hábitos privados, y **uno por cada miembro del grupo** en hábitos grupales — calculando `scheduled_at` y `deadline_at` en UTC según `profiles.timezone` y `days_of_week`. Así nadie puede evadir un fallo simplemente no abriendo la app.
* **Votación de pares (hábitos grupales):**
  * En la pestaña **Fotos**, los demás miembros del grupo ven la evidencia y pueden votar **`VALID` (Cumplió)** o **`REJECT` (Trampa)**.
  * **Plazo máximo de votación: `12 horas`** desde la subida de la evidencia (`voting_expires_at = completed_at + interval '12 hours'`). Pasado ese plazo, la votación se cierra y la evidencia queda firme.
  * **Confirmación en grupos de 2 personas (o voto decisivo):** la app muestra un diálogo explícito (*"¿Estás seguro de marcar esta evidencia como trampa?"*) antes de enviar el voto.
  * Regla de resolución: si el número de votos `REJECT` dentro de las 12h alcanza la **mayoría estricta de los otros miembros del grupo** (`rejects > (group_members - 1) / 2`, o al menos 1 voto en grupos de 2 personas tras confirmación), el hábito se revierte a **`FAILED`**, aparece la alerta de rechazo en el feed y la **racha global** del usuario se reinicia a `0`.

---

## 4. Estructura de Navegación, Pantallas (4 Pestañas) e Identidad Visual

Sistema de diseño cerrado: **Chroma Obsidian & Alabaster — Tema Morado (Violet)** (`skill-diseno-general`):

* **Principios obligatorios:**
  * **Lienzo abierto (sin abuso de tarjetas):** el contenido vive sobre `--bg-canvas` separado por divisores finos `1px solid var(--border-hairline)` y espacio negativo. Las superficies elevadas (`--bg-elevated`) se reservan para navegación, modales, controles interactivos y estados activos.
  * **Iconografía 100% SVG, cero emojis:** trazo lineal uniforme (`stroke-width: 1.6`, `stroke-linecap: round`, `stroke-linejoin: round`, `viewBox="0 0 24 24"`). Prohibido usar emojis en botones, tabs, badges, encabezados o toasts.
  * **Uniformidad cromática + contraste de 3 tonalidades:** toda la UI deriva de una única familia **Morado (Violet)** (heatmaps/matrices al `12%`, `35%`, `65%`, `100%`). El color compañero de alto contraste **Coral / Rojo Crítico** se reserva exclusivamente para CTAs prioritarios, acciones destructivas (`Trampa`, `Salir`), **Tarjetas Grandes de FALLO** y la alarma full-screen `T+120m`.
  * **Micro-interacciones rápidas (`160ms ease`):** barra indicadora activa de `3px` en navegación, `outline: 2px solid var(--accent); outline-offset: 2px` en foco y toasts con opción **Deshacer** en acciones destructivas.
* **Tokens de color (Oscuro *Obsidian* / Claro *Alabaster*):**
  * **Superficies Oscuro (`Obsidian`):** `--bg-canvas: #09090D`, `--bg-elevated: #111117`, `--bg-hover: #191922`, `--border-hairline: rgba(255,255,255,0.08)`, `--border-strong: rgba(255,255,255,0.16)`, `--text-primary: #F4F4F8`, `--text-secondary: #9A9AA8`, `--text-muted: #636372`.
  * **Superficies Claro (`Alabaster`):** `--bg-canvas: #F7F7F9`, `--bg-elevated: #FFFFFF`, `--bg-hover: #ECECF1`, `--border-hairline: rgba(9,9,13,0.09)`, `--border-strong: rgba(9,9,13,0.18)`, `--text-primary: #0D0D12`, `--text-secondary: #525260`, `--text-muted: #828292`.
  * **Acento Morado (`Violet`):** Dark `#8B5CF6` / Hover `#A78BFA` / Soft `rgba(139,92,246,0.14)` / On-accent `#FFFFFF` · Light `#6D28D9` / Hover `#5B21B6` / Soft `rgba(109,40,217,0.10)` / On-accent `#FFFFFF`.
  * **Alto Contraste (Coral / Rojo Crítico — 3 tonos):** Dark Base `#F43F5E` / Emphasis `#FB7185` / Subtle `rgba(244,63,94,0.15)` / On-contrast `#FFFFFF` · Light Base `#E11D48` / Emphasis `#BE123C` / Subtle `rgba(225,29,72,0.10)` / On-contrast `#FFFFFF`.
* **Matriz tipográfica estricta 3×3 (9 tokens exactos, sin tamaños arbitrarios):**
  * **`Plus Jakarta Sans` (UI):** `--fs-sans-lg: 1.75rem (28px)` · `--fs-sans-md: 0.9375rem (15px)` · `--fs-sans-sm: 0.8125rem (13px)`.
  * **`JetBrains Mono` (Datos/Etiquetas):** `--fs-mono-lg: 1.5rem (24px)` · `--fs-mono-md: 0.8125rem (13px)` · `--fs-mono-sm: 0.6875rem (11px, tracking 0.08em, mayúsculas)`.
  * **`DotGothic16` (Display / Nothing OS):** `--fs-dot-lg: 2.5rem (40px)` (relojes/alarmas/porcentajes hero) · `--fs-dot-md: 1.25rem (20px)` (racha global, estado widget) · `--fs-dot-sm: 0.875rem (14px)` (micro-etiquetas técnicas).

1. **Onboarding y Permisos (primera vez):**
   * Registro/Login con correo.
   * Asistente guiado obligatorio en Android para conceder: Notificaciones, Alarmas Exactas (`ACTION_REQUEST_SCHEDULE_EXACT_ALARM`), Full-Screen Intent (`ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT`), Mostrar sobre otras apps (`ACTION_MANAGE_OVERLAY_PERMISSION`), Cámara y **Exención de optimización de batería** (`ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`) para evitar que Xiaomi/Samsung/Oppo maten alarmas.
2. **Tab 1 — `Hoy` (Dashboard principal):**
   * Cabecera con la fecha del día y un **badge compacto de racha global** junto a la fecha (ej. `DOM 20 DIC · 12D RACHA`), botón visible **`+ Nuevo hábito`** y a su derecha un **botón de campanita** que abre un **modal/popover in-place** (sin navegar a otra pantalla) con el **registro de notificaciones**.
   * **Bloque principal destacado:** **porcentaje de cumplimiento del día en grande** (`DotGothic16`, con barra de progreso y contador `X / Y HECHOS`) acompañado de la **matriz tipo GitHub de constancia (8 semanas / 56 días)** en grande usando 4 niveles de opacidad del acento morado (`12%`, `35%`, `65%`, `100%`).
   * **Propuestas grupales no intrusivas:** se muestran al abrir la app para darles visibilidad, pero incluyen opción **`Luego` / descartar temporalmente** para ocultarlas de `Hoy` sin aprobar ni rechazar todavía; siguen disponibles para resolverse desde la **campanita de notificaciones**.
   * Progreso diario del grupo (sin mostrar privados).
   * **Lista de rutinas con alta jerarquía visual:** cada hábito destaca con fondo elevado sutil, borde lateral de `3px` según estado (morado si completado, coral/rojo si atrasado/aplazado/fallado), hora `T` en `DotGothic16`, barra de escalado más legible y CTA directo para **capturar/subir evidencia** (la subida ocurre siempre aquí, nunca en la pestaña Fotos).
   * Modal/pantalla de **Crear Nuevo Hábito**: nombre, privado vs. grupo (validando tope de 3 privados), hora, selector de días L–D. Si es grupal, se envía como **propuesta** que requiere aprobación de todos los miembros del grupo antes de activarse.
  * Sección de **Propuestas pendientes de aprobación** (cuando otro miembro propone un hábito grupal, botones *Aprobar* / *Rechazar*).
3. **Tab 2 — `Fotos` (Galería tipo Instagram — Solo Lectura + Votación):**
   * Feed cronológico vertical de evidencias propias (incluyendo privadas solo visibles para ti con insignia de candado) y de tus grupos.
   * Muestra foto, autor, hábito, retraso real (`A tiempo` o `+42 min`), y botones de votación **`Cumplió` / `Trampa`** (solo en fotos ajenas de grupo).
   * **Tarjetas Grandes de FALLO:** cards destacadas en rojo/coral de ancho completo cuando un miembro del grupo falló un hábito ese día (*"Juan falló: Trotar 30 min — Sin evidencia tras +2h 30m"*).
4. **Tab 3 — `Widget`:**
   * Vista previa interactiva del widget de pantalla de inicio (progreso del día, próximo hábito, contador de atrasados y botón rápido de acceso).
   * Botón para fijar/configurar qué grupo se muestra en el widget nativo de Android (Glance) / iOS (WidgetKit).
5. **Tab 4 — `Perfil / Reglas`:**
   * Datos del usuario (nombre, correo, avatar).
   * **Selector de Tema:** Claro / Oscuro / Sistema.
   * **Mis Grupos (máx. 3):** crear grupo (genera código único + botón copiar), unirse por código, ver miembros (máx. 5) y salir del grupo.
   * **Amigos:** listado automático de contactos con los que compartes grupo.
   * **Ajustes de alertas:** activar/desactivar respaldo por correo, sonido/vibración de alarma invasiva y acceso rápido para revisar el estado de permisos del sistema operativo.

---

## 5. Esquema de Base de Datos (Supabase PostgreSQL + RLS)

Crea una migración inicial (`supabase/migrations/0001_init.sql`) con estas tablas, índices, triggers y políticas RLS:

```sql
-- Extensiones necesarias
create extension if not exists "pgcrypto";
create extension if not exists "pg_cron";

-- 1. Perfiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  avatar_url text,
  timezone text not null default 'America/Caracas',
  theme_preference text not null default 'system' check (theme_preference in ('light', 'dark', 'system')),
  email_fallback_enabled boolean not null default true,
  current_streak int not null default 0,
  best_streak int not null default 0,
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

-- Trigger: máx. 3 grupos por usuario y máx. 5 miembros por grupo
create or replace function public.enforce_group_limits()
returns trigger language plpgsql as $$
declare
  user_group_count int;
  group_member_count int;
begin
  select count(*) into user_group_count from public.group_members where user_id = new.user_id;
  if user_group_count >= 3 then
    raise exception 'MAX_GROUPS_REACHED: Un usuario puede pertenecer a máximo 3 grupos.';
  end if;

  select count(*) into group_member_count from public.group_members where group_id = new.group_id;
  if group_member_count >= 5 then
    raise exception 'GROUP_FULL: Un grupo puede tener máximo 5 personas.';
  end if;

  return new;
end;
$$;

create trigger trg_enforce_group_limits
before insert on public.group_members
for each row execute function public.enforce_group_limits();

-- 3. Hábitos (privados máx. 3 por usuario, o grupales)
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

-- Trigger: máx. 3 hábitos privados activos por usuario
create or replace function public.enforce_private_habit_limit()
returns trigger language plpgsql as $$
declare
  private_count int;
begin
  if new.is_private = true and new.active = true then
    select count(*) into private_count
    from public.habits
    where owner_id = new.owner_id and is_private = true and active = true and id <> coalesce(new.id, gen_random_uuid());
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
  delay_minutes int default 0,
  photo_path text,
  photo_captured_at timestamptz,
  proof_source text check (proof_source in ('live_camera', 'recent_screenshot')),
  failure_reason text, -- 'timeout' | 'peer_rejected'
  created_at timestamptz not null default now(),
  unique (habit_id, user_id, log_date)
);

-- 5. Votación de evidencia en hábitos grupales
create table public.evidence_votes (
  log_id uuid not null references public.habit_logs(id) on delete cascade,
  voter_id uuid not null references public.profiles(id) on delete cascade,
  vote text not null check (vote in ('VALID', 'REJECT')),
  created_at timestamptz not null default now(),
  primary key (log_id, voter_id)
);

-- Habilitar RLS en todas las tablas
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.habits enable row level security;
alter table public.habit_approvals enable row level security;
alter table public.habit_logs enable row level security;
alter table public.evidence_votes enable row level security;
```

**Políticas RLS obligatorias a implementar en la migración (usar siempre `TO authenticated`, `(select auth.uid())`, y `USING` + `WITH CHECK` en `UPDATE`; nunca usar `auth.role()` deprecado ni `SECURITY DEFINER` expuesto en `public` sin verificación):**

* `habits`: `SELECT` permitido solo si `(is_private = true AND owner_id = (select auth.uid()))` OR `(is_private = false AND EXISTS (SELECT 1 FROM group_members gm WHERE gm.group_id = habits.group_id AND gm.user_id = (select auth.uid())))`.
* `habit_approvals`: solo miembros del mismo `group_id` del hábito pueden leer y registrar su propia decisión (`user_id = (select auth.uid())`).
* `habit_logs`: misma regla estricta de aislamiento; nadie fuera del grupo ni ningún tercero puede leer un log con `is_private = true`.
* `evidence_votes`: solo miembros del mismo `group_id` pueden votar, `voter_id <> log.user_id` (prohibido autovotarse) y solo mientras `now() <= log.voting_expires_at`.
* `Storage (bucket: habit-proofs)`: bucket **privado**. Ruta obligatoria `private/{user_id}/{log_id}.webp` (solo accesible por `user_id`) y `group/{group_id}/{user_id}/{log_id}.webp` (accesible solo por miembros de `group_id`). Recordar otorgar políticas `INSERT`, `SELECT` y `UPDATE` si se usa upsert.

---

## 6. Edge Functions y Jobs (`supabase/functions/`)

Implementa estas 5 funciones en Deno/TypeScript:

1. **`join-group-by-code`**: valida el código de invitación, inserta en `group_members` (respetando triggers de 3 grupos / 5 miembros) y retorna el grupo actualizado.
2. **`snooze-habit-log`**:
   * Verifica que el log esté en `PENDING` y `snoozed_at IS NULL`.
   * Actualiza `status = 'SNOOZED'`, `snoozed_at = now()`, `deadline_at = scheduled_at + interval '150 minutes'`.
   * Si no es privado, consulta `fcm_token` de los demás miembros del grupo y envía notificación push FCM.
3. **`cast-evidence-vote`**:
   * Registra el voto (`VALID` / `REJECT`) validando que el votante pertenece al grupo, no es el dueño del log y `now() <= voting_expires_at` (plazo máximo de 12h).
   * Recalcula mayoría de `REJECT`. Si supera el umbral, cambia `habit_logs.status = 'FAILED'`, `failure_reason = 'peer_rejected'`, reinicia `profiles.current_streak = 0` y notifica al grupo vía FCM.
4. **`evaluate-overdue-habits` (ejecutada por `pg_cron` cada 5 min)**:
   * **Primero**, genera automáticamente cualquier `habit_log` del día faltante para hábitos activos (`approval_status = 'ACTIVE'`) — por dueño en privados y por cada miembro en grupales — usando `profiles.timezone` y `days_of_week`.
   * **Después**, busca `habit_logs` con `status IN ('PENDING', 'SNOOZED')` y `deadline_at <= now()`.
   * Los marca como `status = 'FAILED'`, `failure_reason = 'timeout'` y reinicia `profiles.current_streak = 0`.
   * Envía push FCM a los miembros del grupo (para que vean la tarjeta grande de FALLO en el feed) y llama a **Resend API** para enviar correo de respaldo si el usuario tiene `email_fallback_enabled = true`.
   * Cierra/consolida la racha global diaria cuando el usuario completa todos sus hábitos programados del día (y mantiene la racha intacta en días sin hábitos programados).
5. **`propose-or-approve-group-habit`** (o trigger/RPC segura):
   * Registra el voto `APPROVED` / `REJECTED` de un miembro en `habit_approvals`.
   * Cuando todos los miembros actuales del grupo aprueban, actualiza `habits.approval_status = 'ACTIVE'`, notifica al grupo vía FCM y genera los `habit_logs` si corresponde al día actual. Si algún miembro rechaza, marca `approval_status = 'REJECTED'`.

---

## 7. Arquitectura de Carpetas Recomendada

```text
testigo/
├── app/                          # Expo Router
│   ├── (auth)/                   # login.tsx, register.tsx, permissions-onboarding.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx           # 4 tabs: Hoy, Fotos, Widget, Perfil
│   │   ├── index.tsx             # Hoy (+ Nuevo hábito, captura evidencia)
│   │   ├── photos.tsx            # Galería tipo Instagram + votación + tarjetas FALLO
│   │   ├── widget.tsx            # Config y vista previa del widget
│   │   └── profile.tsx           # Perfil, grupos/códigos, amigos, reglas, claro/oscuro
│   ├── alarm-takeover.tsx        # Pantalla roja full-screen T+120m
│   └── create-habit.tsx          # Modal creación de hábito
├── modules/
│   └── invasive-alarm/           # Expo Native Module (Kotlin + Swift)
│       ├── android/              # AlarmScheduler, FullScreenAlarmActivity, OverlayService, BootReceiver, GlanceWidget
│       └── ios/                  # AlarmKitBridge, WidgetKitBridge
├── src/
│   ├── lib/                      # supabase.ts, fcm.ts, imageValidator.ts
│   ├── services/                 # habitService.ts, alarmSyncService.ts
│   ├── store/                    # Zustand (theme, session, local alarm state)
│   └── components/               # HabitCard, ProofCameraModal, FailFeedCard, VoteBar
└── supabase/
    ├── migrations/0001_init.sql
    └── functions/                # join-group-by-code, snooze-habit-log, cast-evidence-vote, evaluate-overdue-habits, propose-or-approve-group-habit
```

---

## 8. Plan de Ejecución por Fases (Instrucciones para Antigravity)

Trabaja de forma incremental. **No avances a la siguiente fase hasta verificar que el código compila sin errores de TypeScript ni de build:**

* **Fase 1 — Base, Auth, Tema y Supabase:** Inicializa el proyecto Expo TypeScript con Prebuild (`npx expo prebuild`), configura Expo Router con las 4 pestañas, tema claro/oscuro, cliente Supabase, pantallas de Login/Registro y la migración SQL completa (`0001_init.sql`) con RLS y triggers.
* **Fase 2 — Grupos, Hábitos y Dashboard (`Hoy`):** Implementa creación/unión de grupos por código (validando límites 3/5), creación de hábitos privados (máx. 3) y grupales con frecuencia por días de semana, y listado diario en `Hoy`.
* **Fase 3 — Evidencia Fotográfica, Feed (`Fotos`) y Votación:** Implementa captura con cámara en vivo + validación de capturas recientes (`<= 10 min`), compresión WebP, subida a Supabase Storage, galería en `Fotos`, sistema de votación `VALID`/`REJECT` y **Tarjetas Grandes de FALLO**.
* **Fase 4 — Motor Invasivo Nativo y Widget (Android e iOS en paralelo):** Construye **en paralelo** el módulo nativo `invasive-alarm` en Kotlin (Android: `AlarmManager` para la cadena `T-15..T+120`, `FullScreenAlarmActivity`, overlay, `BootCompletedReceiver`, onboarding de permisos/batería y Glance Widget) y en Swift (iOS: `AlarmKit` + notificaciones críticas + `WidgetKit`).
* **Fase 5 — Edge Functions, FCM, `pg_cron` y Resend:** Despliega las Edge Functions (incluyendo generación diaria automática de `habit_logs`, aprobación unánime de hábitos grupales, límite de votación de 12h y racha global), conecta FCM push para snooze/fallo/votos/propuestas, programa el `pg_cron` anti-trampa y valida el flujo completo de extremo a extremo.

---

## 9. Registro de Decisiones Cerradas (Actualizado)

* **Hábitos grupales compartidos por consenso total:** un hábito grupal aplica a todo el grupo y requiere aprobación unánime (`habit_approvals`) antes de activarse; para hábitos individuales existen los hábitos privados (máx. 3).
* **Votación de evidencias:** plazo máximo de **12 horas** (`voting_expires_at`) y diálogo de confirmación explícito en grupos de 2 personas / votos decisivos.
* **Racha global:** por usuario (`current_streak`, `best_streak`). Cualquier fallo la reinicia a `0` para maximizar la presión social; días sin hábitos programados la mantienen intacta.
* **Generación server-side de instancias diarias:** `pg_cron` genera los `habit_logs` diarios automáticamente según `profiles.timezone`, incluso si el usuario no abre la app.
* **Plataformas:** desarrollo de Android (Kotlin) e iOS (Swift) **en paralelo**.
* **Supabase:** nuevo proyecto **`testigo`** creado y `ACTIVE_HEALTHY` en `manuelperoza-prog's Org` (`ayiefahslidedijzpify`), ref **`xrufzelqfchrdrahvivs`**, región **`us-east-1`**.
* **Identidad visual / estética:** **Chroma Obsidian & Alabaster — Morado (Violet)** guardada en `.agents/skills/skill-diseno-general/`: lienzo abierto con divisores `1px`, iconografía 100% SVG sin emojis, tipografía estricta 3×3 (`Plus Jakarta Sans`, `JetBrains Mono`, `DotGothic16`), acento Morado (`#8B5CF6` Dark / `#6D28D9` Light) y par de alto contraste Coral/Rojo Crítico (`#F43F5E` Dark / `#E11D48` Light) en 3 tonalidades.
* **Jerarquía de `Hoy`:** la **racha global** va pequeña junto a la fecha; a la derecha de `+ Nuevo hábito` va una **campanita** que abre un modal in-place con el registro de notificaciones. Las **propuestas grupales** aparecen al abrir la app pero pueden posponerse (`Luego`) sin perderse (quedan en la campanita). Cada **rutina** resalta con superficie elevada, borde lateral `3px` por estado y hora en `DotGothic16`. El bloque protagonista muestra en grande el **porcentaje de cumplimiento del día** y la **matriz de constancia tipo GitHub (8 semanas)**.

**Comienza ahora por la Fase 1:** presenta primero tu lista breve de archivos a crear y luego genera la estructura inicial, la configuración de Expo Prebuild y la migración SQL completa.