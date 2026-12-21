# 05 · Metodología Cambio–Rama

Regla de trabajo obligatoria para el desarrollo en **Testigo**:

1. **Una rama por cambio:** antes de editar código, crear una rama desde `main` con prefijo semántico:
   - `feat/<cambio>` para nuevas funciones.
   - `fix/<cambio>` para correcciones estéticas o de errores.
   - `docs/<cambio>` para documentación.
2. **Un commit por cambio:** cada requisito o ajuste individual debe quedar en su propio commit atómico y descriptivo.
3. **Verificación previa:** ejecutar `npm run typecheck` (y aplicar/verificar migraciones SQL si corresponde) antes de fusionar a `main`.
4. **Merge limpio a `main`:** integrar con `git merge --no-ff <rama>` para mantener el historial de cada cambio y rama trazable.
