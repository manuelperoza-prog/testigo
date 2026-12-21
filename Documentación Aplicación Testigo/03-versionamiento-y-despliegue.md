# 03 · Versionamiento y Despliegue (GitHub Releases + EAS Build)

## Estrategia de versionamiento (SemVer)
Usamos **Semantic Versioning** mediante tags de Git: **`vMAJOR.MINOR.PATCH`**

- **`PATCH` (`v1.0.1`):** correcciones de errores y ajustes visuales menores.
- **`MINOR` (`v1.1.0`):** nuevas funcionalidades compatibles.
- **`MAJOR` (`v2.0.0`):** cambios grandes o incompatibles en la app o base de datos.
- **Pre-releases (`v0.1.0-beta.1`):** versiones de prueba marcadas automáticamente como *Pre-release* en GitHub Releases.

### Reglas de ramas
- `main`: rama estable. Cada tag `v*` publicado sobre `main` dispara el build y el Release.
- `feat/...` y `fix/...`: ramas de trabajo integradas vía Pull Request a `main` (validadas por `ci.yml`).

### Numeración automática de builds
En `eas.json`, los perfiles `preview` y `production` tienen `"autoIncrement": true` con `"appVersionSource": "remote"`, asegurando que el `versionCode` (Android) y `buildNumber` (iOS) siempre suban y permitan instalar nuevas versiones encima de las anteriores sin perder sesión ni alarmas.

---

## Cómo publicar una nueva versión (paso a paso)
1. Actualiza `"version"` en `app.json` (ej. `"0.2.0"`).
2. Haz commit en `main` y crea el tag:
   ```bash
   git add app.json
   git commit -m "chore(release): v0.2.0"
   git tag v0.2.0
   git push origin main --tags
   ```
3. GitHub Actions (`.github/workflows/eas-build.yml`):
   - Ejecuta la compilación en **EAS Build** (`--wait --json`) para generar el **Android (APK)**.
   - Descarga automáticamente el `.apk` generado desde Expo (`artifacts.buildUrl`).
   - Crea automáticamente el **GitHub Release `v0.2.0`** con notas autogeneradas **y el `.apk` ya adjunto en Assets**, listo para descargar desde `Releases` y desde el comprobador in-app.

---

## Actualizador in-app (sin Google Play)
- Implementado en `src/services/updateService.ts` y `src/components/UpdateAvailableModal.tsx`.
- Consulta la API pública de GitHub Releases:
  `https://api.github.com/repos/manuelperoza-prog/testigo/releases/latest`
- Funciona **gratis** en cuanto el repositorio pasa a **público**.
- Se ejecuta silenciosamente al abrir la app y manualmente en **`Perfil → Buscar actualizaciones`**.

---

## Opciones para iPhone (iOS)
Al usar **EAS Build (Opción B)**:
- **TestFlight (recomendada para uso continuo):** requiere Apple Developer Program (\$99/año). Permite instalar en iPhones sin cables, recibir actualizaciones y usar alertas críticas/widgets completos.
- **Desarrollo interno / dispositivo registrado:** EAS firma el `.ipa` para los UDIDs registrados en tu cuenta de Apple Developer.
- **Web (`expo start --web`):** útil para consultar progreso, grupos y feed en navegador (sin alarmas nativas `T+120m`).

---

## Automatización de CI/CD en GitHub Actions

| Workflow | Cuándo corre | Qué hace |
| :--- | :--- | :--- |
| `.github/workflows/ci.yml` | `push` (`main`/`develop`) y PR a `main` | `npm run typecheck`, `expo prebuild --platform android --no-install --clean` y validación de migraciones SQL. |
| `.github/workflows/supabase-deploy.yml` | `push` a `main` tocando `supabase/**` o manual | Ejecuta `supabase db push` **y despliega las 5 Edge Functions** automáticamente. |
| `.github/workflows/eas-build.yml` | Tags `v*` o manual (`workflow_dispatch`) | Dispara EAS Build (`android` / `ios` / `all`) y crea el GitHub Release. |

### Secrets necesarios en GitHub (`Settings → Secrets and variables → Actions`)

| Secret | Para qué sirve |
| :--- | :--- |
| `EXPO_TOKEN` | Autoriza GitHub Actions a disparar builds en EAS Build |
| `SUPABASE_ACCESS_TOKEN` | Token personal con alcance mínimo para CLI de Supabase |
| `SUPABASE_PROJECT_REF` | `xrufzelqfchrdrahvivs` |
| `SUPABASE_DB_PASSWORD` | Contraseña de Postgres del proyecto Supabase |

*(Mientras un secret no esté cargado, el workflow correspondiente se omite limpiamente con un aviso sin fallar.)*
