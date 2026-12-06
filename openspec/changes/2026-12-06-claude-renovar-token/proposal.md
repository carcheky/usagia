# Proposal

## Why

El token OAuth de Claude Code (`~/.claude/.credentials.json`) dura unas 8 h y solo lo renueva
Claude Code cuando se usa. Usagia corre días en segundo plano: si nadie usa `claude` durante la
noche, el token caduca, la caché de Claude Desktop no suele tener un grant con scope
`claude_code`, y la fila de Claude cae al respaldo local («cuota no disponible») hasta que
alguien ejecuta `claude`. Pasó el 2026-12-06: anoche bien, por la mañana sin cuota, y se
arregló solo cuando otra herramienta renovó el token.

Hoy la app solo **avisa** («token de Claude Code caducado: ejecuta `claude` para renovarlo»);
no lo renueva. Se comprobó (2026-12-06, Claude Code 2.1.332) que `claude -p "/usage"` renueva el
token caducado, guarda el par nuevo (access y refresh rotados) y no gasta tokens de IA.

## What Changes

- Antes de resolver los candidatos de Claude, si el token de Claude Code está caducado, la app
  ejecuta `claude -p "/usage"` una vez, vuelve a leer el fichero de credenciales y sigue con el
  token renovado.
- El intento tiene un **enfriamiento** (no se repite en cada refresco si falla) y un tiempo
  límite; un fallo no rompe la fila: se cae al respaldo de siempre y la nota dice por qué.
- Aplica a cualquier refresco: el de fondo, el de abrir el panel (más de 30 s, ver el cambio
  `2026-12-06-panel-refresco-intensidad`) y el botón `↻`; el enfriamiento evita repetir el intento.
- Si el binario `claude` no existe o la renovación falla, la nota de la tarjeta lo dice con el
  motivo en lenguaje llano.
- La app **no** escribe nunca en `~/.claude/.credentials.json` ni llama ella misma al endpoint
  OAuth de renovación: la rotación del refresh token es de Claude Code.

## Capabilities

### New Capabilities
- `claude-credenciales`: cómo Usagia obtiene y mantiene vigente la credencial con la que
  consulta la cuota de Claude (orden de fuentes, token caducado, renovación delegada).

### Modified Capabilities
<!-- Ninguna: el repo no tiene aún una spec del proveedor de Claude. -->

## Impact

- **Código:** `src/main/providers/claude.js` (renovación previa a `resolve`); un módulo pequeño
  para lanzar el comando (`src/main/local/`) para poder simularlo en las pruebas.
- **Pruebas:** `scripts/test-providers.js` (nuevo caso con el lanzador simulado).
- **Documentación:** `FINDINGS.md` (el comando, lo medido y el riesgo conocido), `STATUS.md`.
- **Dependencias:** ninguna nueva. Requiere `claude` en el PATH del usuario; sin él, el
  comportamiento actual no cambia.
- **Riesgo conocido:** los comandos cortos de Claude Code pueden salir antes de guardar un
  refresh token rotado (anthropics/claude-code#95822, corregido para `auth status` en 2.1.318).
  Se mitiga con el enfriamiento y con no lanzarlo si el token está vigente.
- **Fuera de alcance:** renovar tokens de Antigravity o del harness DSH; usar la salida de
  `/usage` como fuente de datos; tokens de `claude setup-token` (no sirven: les falta el scope
  `user:profile`, ver `FINDINGS.md`).
