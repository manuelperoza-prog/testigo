<div align="center">
  <img src="./assets/images/testigo-logo.png" alt="Logo de Testigo" width="112" height="112" />
  <h1>Testigo</h1>
  <p><strong>Hábitos con presión social, alarmas imposibles de ignorar y evidencia fotográfica obligatoria.</strong></p>
  <p>
    Android · iOS · Supabase · Expo Prebuild (SDK 58) · Diseño <em>Chroma Obsidian &amp; Alabaster (Violet)</em>
  </p>
</div>

---

## ¿Qué es Testigo?

Muchas apps de hábitos fallan porque basta con ignorar una notificación o marcar una casilla sin haber hecho nada. **Testigo** cambia las reglas combinando:

- **Alarmas escaladas reales:** recordatorios desde `T-15` hasta `T+90`, apertura a **pantalla completa en `T+120 min`** y una única oportunidad de aplazar (`+30 min`) que avisa a tus amigos.
- **Evidencia fotográfica obligatoria:** cámara en vivo o captura reciente (`<= 10 min`), comprimida en WebP.
- **Transparencia y votación (12h):** si un miembro incumple aparece una **tarjeta grande de `FALLO`** en el feed **`Fotos`**; si sube una foto dudosa, el grupo puede votar **Cumplió / Trampa** durante 12 horas.
- **Racha global:** cualquier fallo reinicia tu racha a **`0`** días. Los días sin hábitos programados la mantienen intacta.

### 3 tipos de hábito

| Tipo | Límite | Quién lo hace | Quién lo ve | ¿Requiere aprobación? |
| :--- | :--- | :--- | :--- | :--- |
| **Privado** | Máx. **3** activos | Solo tú | Nadie más (100% oculto) | No |
| **Personal** | Sin límite | Solo tú | Tus amigos o el grupo elegido | No |
| **Grupal** | Sin límite | **Todos** en el grupo | Solo miembros del grupo | **Sí — consenso unánime** |

---

## Cómo instalar Testigo

### Android (APK directo desde GitHub Releases — sin Google Play)
1. Abre la sección **[Releases](https://github.com/manuelperoza-prog/testigo/releases)** del repositorio.
2. Descarga el archivo **`.apk`** de la última versión estable (`v*`).
3. En tu teléfono Android, toca el archivo descargado. Si te lo pide, habilita **Instalar apps desconocidas** para tu navegador.
4. Abre **Testigo**, inicia sesión (correo y contraseña, correo electrónico, Google o GitHub) y acepta los permisos críticos recomendados (**Notificaciones, Alarmas exactas, Pantalla completa, Mostrar sobre otras apps, Cámara y Exención de batería**).

> **Actualizaciones:** Testigo revisa automáticamente los nuevos **GitHub Releases** al abrirse (y desde **Perfil → Buscar actualizaciones**). Como las compilaciones suben su `versionCode`, puedes instalar el APK nuevo **encima** del anterior sin perder tu sesión ni tus hábitos.

### iPhone (iOS)
Las compilaciones de iOS se generan en la nube con **EAS Build** (`eas.json`). Dependiendo de tu disponibilidad:
- **TestFlight / distribución interna (recomendada):** requiere una cuenta de **Apple Developer Program**.
- **Web (vista rápida sin alarmas nativas):** puedes ejecutarla en navegador con `npm run web`.

---

## Documentación completa

Toda la documentación técnica y de producto está organizada en [`Documentación Aplicación Testigo/`](./Documentación%20Aplicación%20Testigo/):

1. [**01 · Producto y Reglas de Negocio**](./Documentación%20Aplicación%20Testigo/01-producto-y-reglas.md) — los 3 tipos de hábito, propuestas posponibles (`Luego`), alarmas `T-15..T+150`, evidencia `<= 10 min`, votación 12h y racha global.
2. [**02 · Arquitectura, Base de Datos y Edge Functions**](./Documentación%20Aplicación%20Testigo/02-arquitectura-y-bd.md) — stack cerrado, migraciones `0001..0005`, Storage privado, las 5 Edge Functions, `pg_cron` y el módulo nativo Kotlin/Swift.
3. [**03 · Versionamiento y Despliegue**](./Documentación%20Aplicación%20Testigo/03-versionamiento-y-despliegue.md) — SemVer (`vMAJOR.MINOR.PATCH`), EAS Build (Android + iOS), GitHub Releases, comprobador in-app y CI/CD completo.
4. [**04 · OAuth y Seguridad**](./Documentación%20Aplicación%20Testigo/04-oauth-y-seguridad.md) — guía paso a paso para Google y GitHub (gratis), por qué se omitió Apple, secrets opcionales y checklist de seguridad.

---

## Desarrollo local

```bash
# 1. Instalar dependencias
npm install --legacy-peer-deps

# 2. Configurar variables de entorno
cp .env.example .env
# Completa EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY

# 3. Verificar tipos y prebuild nativo (Android)
npm run typecheck
npx expo prebuild --platform android --no-install

# 4. Ejecutar en Development Build o vista rápida web
npm run android   # o npm run ios (macOS)
npm run web       # vista rápida en http://localhost:8081
```

---

## Publicar una nueva versión (SemVer)

```bash
# Actualiza "version" en app.json y luego:
git tag v0.2.0
git push origin main --tags
```

GitHub Actions (`.github/workflows/eas-build.yml`) dispara automáticamente **EAS Build** (Android APK e iOS) y crea el **GitHub Release `v0.2.0`** con notas autogeneradas. Los cambios en `supabase/` se despliegan automáticamente (migraciones + 5 Edge Functions) mediante `.github/workflows/supabase-deploy.yml`.

---

## Estado del proyecto

- [x] **Fase 1 —** Base Expo Prebuild SDK 58, 4 pestañas, tema Obsidian/Alabaster (Violet), Auth y migraciones Supabase.
- [x] **Fase 2 —** Grupos (`TST-XXXX`), los 3 tipos de hábito, consenso unánime + `Luego` en campanita y `Hoy` en vivo.
- [x] **Fase 3 —** Cámara/EXIF (`<= 10 min`), WebP, Storage privado, feed `Fotos`, votación 12h y tarjetas `FALLO`.
- [x] **Fase 4 —** Módulo nativo `modules/invasive-alarm` (Kotlin Android + Swift iOS en paralelo), `alarm-takeover.tsx`, permisos y Widget.
- [x] **Fase 5 —** 5 Edge Functions desplegadas, `pg_cron` anti-evasión cada 5 min, racha global y hooks de FCM/Resend.
- [x] **Release & Distribución —** Logo oficial, Auth (contraseña, correo electrónico, recuperación, Google/GitHub), `eas.json`, auto-deploy de Edge Functions y verificador de actualizaciones in-app vía GitHub Releases.
