# 01 · Producto y Reglas de Negocio — Testigo

## ¿Qué problema resuelve Testigo?
Las apps tradicionales de hábitos son fáciles de ignorar: puedes silenciar la notificación o marcar una casilla sin haber cumplido. **Testigo** combina tres mecanismos para eliminar las excusas:

1. **Alarmas locales escaladas e invasivas:** de `T-15` a `T+120 min`, culminando en pantalla completa con sonido/vibración en bucle.
2. **Evidencia fotográfica obligatoria:** cámara en vivo o captura reciente verificada (`<= 10 min`), comprimida en WebP.
3. **Presión social en grupos pequeños:** feed de transparencia con tarjetas grandes de **`FALLO`**, votación comunitaria de **12 horas** y **racha global** por usuario.

---

## Los 3 tipos de hábito (`habit_scope`)

| Tipo | Límite | Quién lo cumple | Quién lo ve | Consenso requerido |
| :--- | :--- | :--- | :--- | :--- |
| **`PRIVATE`** (Privado) | Máx. **3 activos** por usuario | Solo tú | **Nadie más** (100% oculto, ni fotos ni fallos) | No |
| **`PERSONAL`** (Personal) | Sin tope | Solo tú | Tus amigos (`group_id = null`) o el grupo elegido | No |
| **`GROUP`** (Grupal) | Sin tope | **Todos** los miembros del grupo | Solo los miembros del grupo | **Sí — unanimidad** (`habit_approvals`) |

### Propuestas grupales no intrusivas
- Al crear un hábito `GROUP`, nace como `PENDING_APPROVAL` y auto-aprueba al creador.
- Si el grupo tiene más de 1 miembro, el resto recibe una notificación `PROPOSAL`.
- La propuesta aparece al abrir **`Hoy`**, pero incluye el botón **`LUEGO`** para ocultarla temporalmente sin aprobar ni rechazar; permanece accesible desde la **campanita de notificaciones** (modal in-place).
- Si todos aprueban, pasa a `ACTIVE` para todo el grupo. Si alguien rechaza, pasa a `REJECTED`.

---

## Límites de grupos y amigos
- Máximo **3 grupos** por usuario.
- Máximo **5 miembros** por grupo.
- Invitación mediante código alfanumérico único (`TST-XXXX`).
- **Amigos:** se derivan automáticamente de las personas con quienes compartes al menos un grupo.

---

## Escalado de alarmas y aplazamiento (`T`)
- **`T-15 min`:** recordatorio preventivo suave.
- **`T-5 min`:** aviso inminente.
- **`T+0 min`:** hora exacta del hábito.
- **`T+30`, `T+60`, `T+90 min`:** recordatorios persistentes.
- **`T+120 min`:** apertura a pantalla completa (`alarm-takeover.tsx`) con exactamente dos acciones:
  1. **Subir evidencia ahora** (cancela todas las alarmas locales del día).
  2. **Aplazar (+30 min — Última advertencia):** disponible **1 vez al día**; extiende el límite a **`T+150 min`** y notifica a compañeros/amigos (nunca en `PRIVATE`).
- **`T+150 min` (o `T+120` sin aplazar):** pasa a `FAILED` (`timeout`) vía `pg_cron`, publica **tarjeta grande de FALLO**, reinicia la **racha global a 0** y activa push FCM + correo de respaldo (Resend).

---

## Evidencia fotográfica y votación de 12h
- **Cámara en vivo:** siempre válida (`live_camera`).
- **Captura reciente:** solo aceptada si su fecha EXIF / `creationTime` es **`<= 10 minutos`**. Si es más antigua o no verificable, se rechaza.
- **Compresión:** cliente en **WebP**, ancho máximo `1080px`, calidad `0.75`.
- **Dónde se sube:** siempre desde **`Hoy`**. **`Fotos`** es solo lectura + votación.
- **Plazo de votación:** **12 horas** (`voting_expires_at = completed_at + 12h`).
- **Regla de rechazo:** mayoría estricta de los otros miembros (`rejects > (miembros - 1) / 2`, mínimo 1 en grupos de 2 personas con **modal de confirmación explícito**).
- Al alcanzarse la mayoría de `TRAMPA`, el log pasa a `FAILED` (`peer_rejected`) y la racha global vuelve a **`0`**.

---

## Racha global
- Pertenece al usuario (`current_streak`, `best_streak`, `last_streak_date` en `profiles`).
- Sube `+1` al completar todos los hábitos programados del día local.
- Los días sin hábitos programados la mantienen intacta.
- **Cualquier fallo** (`timeout` o `peer_rejected`) la reinicia a **`0`**.
