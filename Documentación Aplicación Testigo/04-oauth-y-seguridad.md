# 04 · OAuth, Secrets y Seguridad

## Proveedores de inicio de sesión
Testigo incluye métodos **100% gratuitos**:
- **Correo + Contraseña** (con recuperación de contraseña en `forgot-password.tsx` / `reset-password.tsx`)
- **Acceso por correo electrónico** (`signInWithOtp`)
- **Google OAuth** (gratis)
- **GitHub OAuth** (gratis)

> **Apple Sign-In fue omitido** porque requiere una suscripción activa al **Apple Developer Program (\$99 USD/año)**.

### URL de callback de Supabase
```text
https://xrufzelqfchrdrahvivs.supabase.co/auth/v1/callback
```

### URLs de redirección permitidas (`Authentication → URL Configuration`)
- `http://localhost:8081/**`
- `testigo://**`

### Configurar Google OAuth (gratis)
1. Google Cloud Console → **APIs & Services → Credentials → Create OAuth client ID → Web application**.
2. Agrega en **Authorized redirect URIs**: `https://xrufzelqfchrdrahvivs.supabase.co/auth/v1/callback`.
3. En **Google Auth Platform → Branding**, coloca `Testigo` y sube `assets/images/testigo-logo.png` (`1024×1024`).
4. Copia **Client ID** y **Client Secret** en Supabase → **Authentication → Sign In / Providers → Google**.

*(Nota: en web con dominio gratuito de Supabase, Google mostrará `xrufzelqfchrdrahvivs.supabase.co` porque es el dominio del callback. En producción móvil nativa puede migrarse a `signInWithIdToken` para mostrar únicamente **Testigo**.)*

### Configurar GitHub OAuth (gratis)
1. GitHub → **Settings → Developer settings → OAuth Apps → New OAuth App**.
2. **Homepage URL:** `http://localhost:8081` (o tu URL pública al lanzar).
3. **Authorization callback URL:** `https://xrufzelqfchrdrahvivs.supabase.co/auth/v1/callback`.
4. Copia **Client ID** y genera un **Client Secret**; pégalos en Supabase → **Authentication → Sign In / Providers → GitHub**.

---

## Secrets opcionales de Supabase Edge Functions
Configúralos en **Supabase Dashboard → Edge Functions → Secrets**:

| Secret | Función |
| :--- | :--- |
| `FCM_SERVER_KEY` | Push FCM en tiempo real (`snooze-habit-log`, `evaluate-overdue-habits`) |
| `RESEND_API_KEY` | Correos de respaldo ante fallos (`evaluate-overdue-habits`) |
| `RESEND_FROM_EMAIL` | Remitente verificado (por defecto `Testigo <alertas@testigo.app>`) |
| `CRON_SECRET` | Header `x-cron-secret` para ejecuciones externas de `evaluate-overdue-habits` |

---

## Checklist de seguridad
- **Nunca** subir `.env` ni exponer `service_role` en el cliente móvil/web (solo `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).
- Todas las tablas públicas tienen **RLS habilitada** usando `TO authenticated`, `(select auth.uid())`, y `USING` + `WITH CHECK` en `UPDATE`.
- Funciones privilegiadas de triggers viven en el esquema `private` (no expuesto por Data API) con `EXECUTE` revocado a `public`, `anon` y `authenticated`.
- Activa **Leaked Password Protection** en Supabase Auth antes de abrir al público.
- Antes de publicar el repositorio como público, confirma que `.gitignore` siga excluyendo `.env`, archivos locales de agentes y artefactos temporales.
