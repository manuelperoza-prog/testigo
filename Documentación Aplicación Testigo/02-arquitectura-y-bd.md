# 02 · Arquitectura, Base de Datos y Edge Functions

## Stack tecnológico cerrado
- **App móvil:** React Native `0.88.2` + TypeScript + **Expo SDK 58 (Prebuild / CNG, sin Expo Go)**
- **Navegación y estilos:** Expo Router (4 pestañas) + NativeWind v4 (`darkMode: 'class'`) + tokens tipados
- **Diseño:** **Chroma Obsidian & Alabaster — Morado (Violet)**, tipografía estricta **3×3** (`Plus Jakarta Sans`, `JetBrains Mono`, `DotGothic16`), iconografía 100% SVG (`lucide-react-native`, trazo `1.6px`), cero emojis
- **Estado:** Zustand + AsyncStorage (con guard SSR para web)
- **Módulos nativos (en paralelo):** `modules/invasive-alarm/` — **Kotlin** (Android) y **Swift** (iOS)
- **Backend:** **Supabase** (`xrufzelqfchrdrahvivs`, región `us-east-1`) — PostgreSQL + RLS + Auth + Storage + Edge Functions + `pg_cron`
- **Push y Email:** Firebase Cloud Messaging (FCM) + Resend

---

## Esquema de base de datos (`supabase/migrations/`)

| Migración | Contenido |
| :--- | :--- |
| `0001_init.sql` | Tablas (`profiles`, `groups`, `group_members`, `habits`, `habit_approvals`, `habit_logs`, `evidence_votes`, `notifications`), triggers de invariantes (3/5/3), índices, helpers `private.*`, RLS endurecida y bucket privado `habit-proofs`. |
| `0002_harden_group_creator_trigger.sql` | Mueve `add_group_creator_as_owner()` al esquema `private` sin permisos de ejecución externos. |
| `0003_add_personal_habit_scope.sql` | Agrega `habit_scope` (`PRIVATE` / `PERSONAL` / `GROUP`), constraints actualizadas, RLS por ámbito y ruta Storage `personal/`. |
| `0004_group_proposal_trigger.sql` | Auto-aprueba al creador al proponer un hábito `GROUP` y crea notificaciones `PROPOSAL` para el resto del grupo. |
| `0005_pg_cron_anti_cheat_and_streak.sql` | Job `pg_cron` (`testigo-evaluate-overdue-5m`, cada 5 min) con generación diaria anti-evasión por `timezone`, timeouts `FAILED`, racha global a 0 y consolidación `+1`. |

### Rutas del bucket privado `habit-proofs` (`image/webp`, máx. 5 MB)
- `private/{user_id}/{log_id}.webp` — lectura/escritura solo por `user_id`.
- `personal/{user_id}/{log_id}.webp` — escritura solo `user_id`; lectura para `user_id` y amigos que compartan grupo.
- `group/{group_id}/{user_id}/{log_id}.webp` — lectura para miembros de `group_id`; escritura solo para `user_id`.

---

## Edge Functions (`supabase/functions/`)

| Función | JWT | Propósito |
| :--- | :--- | :--- |
| `join-group-by-code` | `true` | Valida código `TST-XXXX`, evita duplicados y aplica límites 3 grupos / 5 miembros. |
| `propose-or-approve-group-habit` | `true` | Registra decisión `APPROVED` / `REJECTED` en `habit_approvals`, activa al alcanzar consenso unánime o rechaza y notifica. |
| `cast-evidence-vote` | `true` | Registra `VALID` / `REJECT` en ventana de 12h (no autovoto, no `PRIVATE`), calcula mayoría y revierte a `FAILED` + racha `0`. |
| `snooze-habit-log` | `true` | Aplica único aplazamiento diario (`T+150 min`), notifica a pares y envía push FCM si existe `FCM_SERVER_KEY`. |
| `evaluate-overdue-habits` | `false` (`CRON_SECRET` o JWT) | Procesa vencidos con Resend (email respaldo) + FCM push cuando los secrets están configurados. |

---

## Módulo nativo `modules/invasive-alarm/`
- **Android (Kotlin):** `AlarmScheduler` (`setAlarmClock` + `setExactAndAllowWhileIdle`), `AlarmReceiver`, `FullScreenAlarmActivity` (`showWhenLocked` + `turnScreenOn` + audio/vibración en bucle), `OverlayService`, `BootCompletedReceiver`, `TestigoWidgetProvider` (`AppWidgetProvider`) e `InvasiveAlarmModule`.
- **iOS (Swift):** `InvasiveAlarmModule` (`UNUserNotificationCenter` con niveles `timeSensitive` / `critical` + `WidgetCenter.shared.reloadAllTimelines()`) y `WidgetKitBridge` (`App Group` `group.com.testigo.app`).
