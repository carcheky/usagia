# Design

## Context

Ver `proposal.md` (Why). Estado actual en `src/main/providers/claude.js`:

- `resolve()` descarta el token de `~/.claude` si `isExpired(expiresAt)` y cae a Claude Desktop
  (grants que duran semanas, pero no siempre hay uno con scope `claude_code`).
- `fetchUsage()` cachea por cuenta: 2 min un acierto, 1 min un fallo, 10 min un 429.
- Las credenciales se **releen del disco en cada consulta** (`credentials.claudeCodeToken()`):
  no hay estado en memoria que invalidar. Renovar el fichero basta.

Medido el 2026-12-06 (Claude Code 2.1.332), con `expiresAt` forzado una hora al pasado:
`claude -p "/usage"` terminó bien en ~5 s, renovó el token (nuevo `expiresAt` +8 h), **rotó y
guardó** el refresh token, devolvió la cuota y la sesión siguió abierta. Con el token vigente no
toca el fichero. Resultado local (`local_command`, 0 turnos, 0 tokens).

El token de `claude setup-token` **no sirve**: le falta el scope `user:profile` y el endpoint de uso
responde 403.

## Goals / Non-Goals

**Goals:**
- Que la fila de Claude siga con cuota real tras horas sin que nadie use `claude`.
- Cero consumo de tokens de IA y cero escritura propia en las credenciales de Claude Code.

**Non-Goals:**
- Implementar la renovación OAuth dentro de Usagia (rotar el refresh token a mano arriesga
  dejar al usuario deslogueado si se hace mal).
- Parsear la salida de `/usage` como fuente de datos (texto libre, cambia entre versiones).
- Renovar credenciales de otros proveedores.

## Decisions

1. **Delegar en `claude -p "/usage"`** y no en `claude auth status` ni en un `claude -p` con
   prompt. `auth status` no está documentado como refresco y hay incidencias públicas de que no
   refresca o de que pierde el par rotado (#44945, #95822); un prompt consume cuota.
   `/usage` es un comando local, sin turno de modelo, y la prueba real renovó y guardó.
2. **Solo si el token de `~/.claude` está caducado y no hay token manual.** Con el token vigente
   no se lanza nada: minimiza la exposición a #95822 (que solo afecta cuando hay un refresh en
   vuelo).
3. **Enfriamiento global de 10 min**, no por cuenta: el fichero es único. Además, una promesa
   «en vuelo» compartida: si dos cuentas de Claude piden a la vez, comparten un solo proceso.
   El enfriamiento cuenta desde el final del intento, tenga éxito o no.
4. **Lanzador aislado** (`src/main/local/claude-cli.js`, `run(args, timeout)`), como `ps.js`, para
   poder simularlo en `test-providers.js` sin proceso real. `execFile` con `windowsHide`, tiempo
   límite 30 s, stdout/stderr ignorados (el hook `SessionEnd` del usuario puede escribir en
   stderr y no nos afecta).
5. **Localización del binario:** `claude` por PATH y, si no aparece, `~/.local/bin/claude(.exe)`
   (instalación nativa). Una app de Electron lanzada por el menú de inicio puede tener un PATH
   distinto al de la terminal.
6. **Sin tocar el fichero:** tras el comando, `resolve()` vuelve a leer con
   `credentials.claudeCodeToken()`; no se lee el contenido del refresh token.
7. **Notas:** reutilizar la nota actual («token de Claude Code caducado…») y añadir el motivo del
   fallo de renovación (`no instalado`, `tiempo agotado`, `sin efecto`).

## Risks / Trade-offs

- [El comando sale antes de guardar el par rotado (#95822) y desloguea a Claude Code] →
  solo se lanza con el token ya caducado, nunca en bucle (enfriamiento), y la prueba real con
  2.1.332 guardó bien. Si ocurriera, el usuario ejecuta `claude auth login`; se documenta en
  `FINDINGS.md`.
- [Dos procesos de Claude Code renuevan a la vez] → Claude Code usa su propio lock
  (`.oauth_refresh.lock`); además el enfriamiento limita nuestra parte.
- [`claude` no está en el PATH de Electron] → decisión 5 y nota visible; el comportamiento sin
  renovar es el actual.
- [El comando cambia en una versión futura] → un fallo se degrada al respaldo; la prueba de
  verificación manual queda en `FINDINGS.md` para repetirla tras actualizar Claude Code.
- [Latencia: ~5 s en el primer refresco con token caducado] → ocurre como mucho una vez cada
  10 min y fuera del camino de render; la fila muestra el último resultado mientras tanto.
