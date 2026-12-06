# Tasks

## 1. Lanzador de `claude`

- [x] 1.1 Escribir en `scripts/test-local.js` las pruebas de `src/main/local/claude-cli.js` (rojo): resuelve `{ok:true}` con salida 0, `{ok:false, reason:'no-instalado'}` si `ENOENT`, `{ok:false, reason:'tiempo'}` si agota el tiempo, y prueba el PATH y el respaldo `~/.local/bin`. Verificar: `npm test` falla solo en esas pruebas.
- [x] 1.2 Implementar `src/main/local/claude-cli.js` (`run(args, timeout)` con `execFile`, `windowsHide`, 30 s). Verificar: las pruebas de 1.1 pasan en verde.

## 2. Renovación en el proveedor de Claude

- [x] 2.1 Escribir en `scripts/test-providers.js` (rojo) con el lanzador simulado y el HOME falso: token caducado → se lanza `claude -p /usage` una vez y se usa el token releído; token vigente y token manual → no se lanza; fallo → enfriamiento de 10 min (no se repite en el siguiente refresco) y el respaldo local con su nota; dos cuentas a la vez → un solo proceso. Verificar: fallan solo esas pruebas.
- [x] 2.2 Implementar en `src/main/providers/claude.js` la renovación previa a `resolve()` con enfriamiento global y promesa compartida, y las notas de motivo (`no instalado`, `tiempo agotado`, `sin efecto`). Verificar: `npm test` y `npm run lint` en verde; las pruebas de 2.1 pasan sin tocar otras suites.
- [x] 2.3 Commit `fix:` con 1.x y 2.x (la prueba va en el mismo commit que el arreglo). Verificar: `git status --porcelain` vacío tras el commit y `commitlint` aceptado.

## 3. Documentación y verificación real

- [x] 3.1 Documentar en `FINDINGS.md` (sección 2 o 5) el comando, lo medido el 2026-12-06 (token forzado a caducar, par rotado y guardado), el riesgo de #95822 y que `setup-token` da 403 por scope. Regenerar el índice con `node scripts/docs-metrics.js --fix FINDINGS.md`. Verificar: `npm test` (suite `test-docs.js`) en verde.
- [x] 3.2 Actualizar `STATUS.md` con la fecha y lo que cambió y apuntar la sesión en *Sesiones activas*. Verificar: `npm test` en verde y `git status --porcelain` solo con lo propio.
- [x] 3.3 Verificación con la app real: con la beta publicada, forzar `expiresAt` al pasado y comprobar que la tarjeta recupera la cuota en un refresco sin ejecutar `claude` a mano; dejar el resultado en `FINDINGS.md`. Verificar: captura de la tarjeta con cuota real tras el refresco.
  - **HECHA (2026-12-06):** con el token caducado y **ningún** proceso Claude Code vivo, la app lo renovó sola (`accessToken` y `refreshToken` rotados y guardados, `expiresAt` +8 h); el control **sin** la app no lo renovó; `claude auth status` siguió en `loggedIn: true`. La tarjeta enseñó cuota real de Claude (77 % / 66 %) con la fuente "Claude Code". Detalle en `FINDINGS.md` §2.
- [x] 3.4 Archivar el cambio con `openspec archive 2026-12-06-claude-renovar-token` y actualizar la tabla de `openspec/README.md`. Verificar: `openspec validate` sin errores y la spec `claude-credenciales` presente en `openspec/specs/`.
