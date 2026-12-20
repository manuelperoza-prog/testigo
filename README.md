# Testigo

Aplicación móvil multiplataforma (**React Native + Expo Prebuild / CNG** + módulos nativos **Kotlin / Swift** + **Supabase**) de **hábitos invasivos con presión social en grupos pequeños y evidencia fotográfica obligatoria**.

---

## Pilares y reglas del producto

- **Grupos pequeños y 3 tipos de hábito (`habit_scope`):** máximo **3 grupos** por usuario y **5 miembros** por grupo (invitación por código único `TST-XXXX`).
  - **`PRIVATE` (máx. 3 activos):** 100% invisibles para todos los demás.
  - **`PERSONAL` (sin tope):** solo los cumples tú y no requieren consenso (ej. ir al gimnasio o programar), pero tus amigos (o el grupo asignado) sí ven tu progreso, fotos y fallos.
  - **`GROUP` (consenso total):** se proponen y requieren aprobación unánime en `habit_approvals` antes de activarse; una vez activos, todos los miembros deben cumplirlos. Las propuestas aparecen al abrir `Hoy` y pueden posponerse temporalmente (`Luego`) quedando disponibles en el **modal de la campanita**.
- **Racha global:** cualquier fallo (timeout o rechazo grupal) la reinicia a `0`; los días sin hábitos programados la mantienen intacta.
- **Escalado local invasivo:** recordatorios desde `T-15` hasta `T+90`, apertura a pantalla completa en `T+120` con una única opción de aplazar (`+30 min`) que notifica al grupo, y fallo definitivo en `T+150` (o `T+120` sin aplazar).
- **Evidencia obligatoria y votación 12h:** captura en vivo o reciente (`<= 10 min`) comprimida a WebP (máx. 1080px). Subida únicamente desde **Hoy**; la pestaña **Fotos** es lectura + votación (`Cumplió` / `Trampa`) durante **12 horas**, con confirmación explícita en votos decisivos o grupos de 2 personas.
- **Verificación en nube anti-evasión:** `pg_cron` genera las instancias diarias según `profiles.timezone` y evalúa vencimientos cada 5 minutos, publicando tarjetas grandes de `FALLO`, push FCM y correo de respaldo vía Resend.

---

## Sistema de diseño

**Chroma Obsidian & Alabaster — Morado (Violet):**

- **Doble modo persistente:** `Obsidian` (`#09090D` / `#111117`) y `Alabaster` (`#F7F7F9` / `#FFFFFF`), más opción `Sistema`.
- **Acento principal Morado:** `#8B5CF6` (Dark) / `#6D28D9` (Light).
- **Alto contraste 3 tonos Coral / Rojo crítico:** `#F43F5E` (Dark) / `#E11D48` (Light), reservado para CTAs prioritarios, `Trampa`, tarjetas `FALLO` y alarma `T+120m`.
- **Tipografía estricta 3×3:** `Plus Jakarta Sans` (UI), `JetBrains Mono` (datos/etiquetas) y `DotGothic16` (porcentaje hero, horas, racha y widget).
- **Iconografía:** 100% vector SVG (`lucide-react-native`, trazo `1.6px`), cero emojis.

---

## Stack tecnológico

| Capa | Tecnología |
| :--- | :--- |
| App móvil | React Native `0.88.2` + TypeScript + Expo SDK `58` (Prebuild / CNG, **sin Expo Go**) |
| Navegación y estilos | Expo Router (4 tabs) + NativeWind v4 + tokens tipados |
| Motor nativo (en paralelo) | Kotlin (`AlarmManager`, `FullScreenIntent`, overlay, Glance) y Swift (`AlarmKit`, `WidgetKit`) |
| Estado | Zustand + AsyncStorage |
| Backend / BD | Supabase (`xrufzelqfchrdrahvivs`, `us-east-1`): PostgreSQL + RLS + Auth + Storage + Edge Functions + `pg_cron` |
| Push y Email | Firebase Cloud Messaging (FCM) + Resend |

---

## Estructura del proyecto

```text
AppTestigo/
├── .github/workflows/          # CI/CD (ci.yml, supabase-deploy.yml, eas-build.yml)
├── app/
│   ├── _layout.tsx             # Fuentes, sesión Supabase, tema, guardia Auth, create-habit y alarm-takeover
│   ├── alarm-takeover.tsx      # Pantalla full-screen T+120m (Subir evidencia / Aplazar +30m)
│   ├── create-habit.tsx        # Modal creación de hábito (PERSONAL / PRIVATE / GROUP)
│   ├── (auth)/                 # login.tsx (contraseña, correo electrónico, Google/GitHub), register.tsx, forgot-password.tsx, reset-password.tsx, permissions-onboarding.tsx
│   └── (tabs)/                 # Hoy, Fotos, Widget, Perfil
├── modules/
│   └── invasive-alarm/         # Expo Native Module (Kotlin Android + Swift iOS)
│       ├── android/            # AlarmScheduler, AlarmReceiver, FullScreenAlarmActivity, OverlayService, BootCompletedReceiver, TestigoWidgetProvider
│       └── ios/                # InvasiveAlarmModule.swift, WidgetKitBridge.swift, podspec
├── src/
│   ├── components/             # DotMatrixHeatmap, HabitRoutineCard, ProposalBanner, NotificationBellModal, ProofCameraModal, FailFeedCard, VoteBar
│   ├── lib/                    # supabase.ts, imageValidator.ts
│   ├── services/               # groupService.ts, habitService.ts, evidenceService.ts, alarmSyncService.ts
│   ├── store/useAppStore.ts    # Zustand (sesión, perfil, tema persistente, modal campana)
│   ├── theme/                  # tokens.ts y usePalette.ts
│   ├── types/database.ts       # Tipos generados desde Supabase
│   └── utils/dates.ts          # Fechas locales, UTC deadlines, códigos TST-XXXX y matriz 56D
└── supabase/
    ├── functions/              # join-group-by-code, propose-or-approve-group-habit, cast-evidence-vote, snooze-habit-log, evaluate-overdue-habits
    └── migrations/             # 0001_init.sql .. 0005_pg_cron_anti_cheat_and_streak.sql
```

---

## Desarrollo local

1. **Instalar dependencias:**
   ```bash
   npm install --legacy-peer-deps
   ```
2. **Variables de entorno:**
   Copia `.env.example` a `.env` y completa los valores de tu proyecto Supabase (nunca subas `.env` ni claves `service_role`):
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://xrufzelqfchrdrahvivs.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
3. **Verificación de tipos y Prebuild nativo:**
   ```bash
   npm run typecheck
   npx expo prebuild --platform android --no-install
   ```
4. **Ejecución (Development Build):**
   ```bash
   npm run android   # o npm run ios en macOS
   ```

---

## CI/CD (GitHub Actions)

| Workflow | Trigger | Qué ejecuta |
| :--- | :--- | :--- |
| [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) | `push` (`main`/`develop`), `pull_request` (`main`) | `npm run typecheck`, verificación de `expo prebuild --platform android --no-install --clean` y validación de migraciones SQL |
| [`.github/workflows/supabase-deploy.yml`](./.github/workflows/supabase-deploy.yml) | `push` a `main` en `supabase/**` o manual | `supabase db push` cuando existen los secrets de Supabase |
| [`.github/workflows/eas-build.yml`](./.github/workflows/eas-build.yml) | Tags `v*` o manual (`workflow_dispatch`) | Dispara compilación remota en EAS Build (`android` / `ios` / `all`) |

### Secrets opcionales para activar despliegues automáticos

Configúralos en **Settings → Secrets and variables → Actions** del repositorio:

| Secret | Workflow | Descripción |
| :--- | :--- | :--- |
| `SUPABASE_ACCESS_TOKEN` | `supabase-deploy.yml` | Personal Access Token con alcance mínimo sobre el proyecto |
| `SUPABASE_PROJECT_REF` | `supabase-deploy.yml` | `xrufzelqfchrdrahvivs` |
| `SUPABASE_DB_PASSWORD` | `supabase-deploy.yml` | Contraseña de la base de datos Postgres de Supabase |
| `EXPO_TOKEN` | `eas-build.yml` | Token de Expo / EAS para lanzar builds remotos |

*(Si algún secret aún no está configurado, el workflow correspondiente se omite con un aviso informativo sin romper el pipeline.)*

---

## Estado por fases

- [x] **Fase 1 — Base, Auth, Tema y Supabase:** Expo Prebuild SDK 58, 4 pestañas, tema Obsidian/Alabaster (Violet) persistente, Auth (login/registro), migraciones SQL con los 3 tipos de hábito (`PRIVATE` / `PERSONAL` / `GROUP`) y RLS sin advertencias de seguridad (`get_advisors`), tipos TypeScript generados, `tsc --noEmit` y `expo prebuild` (Android) verificados.
- [x] **Fase 2 — Grupos, Hábitos y Dashboard (`Hoy`):** creación/unión de grupos por código único (`TST-XXXX`, Edge Function `join-group-by-code`), límites 3/5, creación de hábitos en sus 3 ámbitos (`PRIVATE` máx. 3, `PERSONAL` sin tope, `GROUP` por consenso unánime vía Edge Function `propose-or-approve-group-habit` + trigger de notificaciones), botón `Luego` en propuestas y dashboard `Hoy` + `Perfil` conectados en vivo a Supabase.
- [x] **Fase 3 — Evidencia fotográfica, Feed (`Fotos`) y Votación 12h:** cámara en vivo (`expo-camera`), capturas recientes validadas (`<= 10 min` vía EXIF / `creationTime`), compresión WebP (`<= 1080px`, `0.75`), Storage privado `habit-proofs` con signed URLs, feed `Fotos`, Edge Function `cast-evidence-vote`, votación 12h con confirmación decisiva y tarjetas grandes de `FALLO`.
- [x] **Fase 4 — Motor invasivo nativo y Widget (en paralelo):** módulo local `modules/invasive-alarm` en Kotlin (Android: `AlarmManager`/`setAlarmClock` para `T-15..T+120`, `FullScreenAlarmActivity`, `OverlayService`, `BootCompletedReceiver`, `TestigoWidgetProvider`) y Swift (iOS: `UNUserNotificationCenter` crítico/time-sensitive, `WidgetKitBridge` con App Group), pantalla `alarm-takeover.tsx`, onboarding de permisos nativos y pestaña `Widget` conectada en vivo.
- [x] **Fase 5 — Edge Functions, FCM, `pg_cron` y Resend:** desplegadas las 5 Edge Functions (`join-group-by-code`, `propose-or-approve-group-habit`, `cast-evidence-vote`, `snooze-habit-log`, `evaluate-overdue-habits`), programado el job `pg_cron` `testigo-evaluate-overdue-5m` (`*/5 * * * *`) con generación diaria anti-evasión, evaluación de timeouts, racha global automática y hooks listos para `FCM_SERVER_KEY` y `RESEND_API_KEY`.

### Secrets opcionales de Edge Functions (Supabase Dashboard)

| Secret | Uso |
| :--- | :--- |
| `FCM_SERVER_KEY` | Envío real de push FCM al aplazar o fallar un hábito |
| `RESEND_API_KEY` | Correo de respaldo vía Resend ante fallos (`email_fallback_enabled`) |
| `RESEND_FROM_EMAIL` | Remitente verificado en Resend (por defecto `Testigo <alertas@testigo.app>`) |
| `CRON_SECRET` | Header `x-cron-secret` para invocar `evaluate-overdue-habits` desde cron externo |
