# 0003 · Router corto, recetas aparte y topes de tamaño

> **Para quién:** quien vaya a tocar `AGENTS.md`, las recetas, `STATUS.md`, `FINDINGS.md` o la skill de documentación.
> **Responde a:** por qué el enrutado de arranque es corto, dónde vive cada cosa tras la reorganización de 2026-12-12 y qué tope tiene cada fichero.
> **Verificado:** 2026-12-12 · tamaños medidos con `chars/4` sobre el repo en `beta` (commit `37dc09d` y el cambio que acompaña a este ADR).
> **No cubre:** el método en sí ([../METODOLOGIA.md](../METODOLOGIA.md)) ni el porqué de `docs/` ([0001](0001-documentacion-para-humanos-y-agentes.md)).

- **Estado:** aceptada. Sustituye en parte a [0002](0002-skill-y-reparto-del-contexto.md) (ubicación de la skill y tope de `STATUS.md`).
- **Fecha:** 2026-12-12
- **Decisión de:** reorganización de la documentación (tareas T1 a T6), a petición del usuario

## Contexto

Una medición externa del arranque de una sesión dio ~11,4 k tokens antes de tocar nada:
`AGENTS.md` + catálogo de skills + `docs/README.md` + `METODOLOGIA.md` entera. Además:

- La tabla de recetas (§4 de `METODOLOGIA.md`) costaba ~1,3 k, pero obligaba a abrir
  el documento entero (~4 k) para llegar a ella.
- `FINDINGS.md` mezclaba proveedores y cuotas con cosas de la app y del pipeline: de
  sus 33 secciones solo 5 eran de un único proveedor, así que partir **por proveedor**
  no habría ordenado nada.
- Las recetas «Error al arrancar» e «Instalar NSIS» cargaban `historial.md` entero
  (12,7 k tokens) sin decir qué sección.
- El ADR 0002 había quedado desfasado: descartaba «skill en el repo» y fijaba
  `STATUS.md` ≤ 250, que ya se cumple.
- La skill repetía la tabla «dónde escribir» de `METODOLOGIA.md` §5, que su propio §6
  llama defecto.

## Decisión

1. **`AGENTS.md` raíz es un router de ≤ 150 líneas**; los `AGENTS.md` locales
   (`src/main`, `scripts`, `src/renderer`) tienen ≤ 80 y se cargan solo al tocar esa
   carpeta (caché templada). La tabla de suites vive en `scripts/AGENTS.md`.
2. **Las recetas salen de `METODOLOGIA.md`** a [../recetas.md](../recetas.md). El
   enrutado queda `AGENTS.md` → `docs/README.md` → `docs/recetas.md` → documento, sin
   cargar `METODOLOGIA.md` salvo para documentar. Las recetas citan la sección concreta
   de los ficheros largos, nunca `historial.md` entero.
3. **`STATUS.md` es la foto viva, ≤ 250 líneas**; lo cerrado va a `docs/historial.md`
   (sección «STATUS archivado»).
4. **La skill `usagia-docs` vive en el repo**, en `.agents/skills/usagia-docs/`. Es solo
   el disparador (≤ 100 líneas): apunta a las recetas y a `METODOLOGIA.md` §5, sin
   copiar su tabla. Esto sustituye la alternativa descartada en 0002.
5. **`FINDINGS.md` se organiza por materia, no por proveedor**: solo proveedores y
   cuotas; lo de la app y el pipeline vive en `docs/releases.md`, `docs/panel.md`,
   `docs/desarrollo.md` y `docs/app-instalada.md`.
6. **Los topes los comprueba `scripts/test-docs.js`** (los añade la tarea siguiente, T5):
   hasta entonces son una convención. Un tope que nadie comprueba se incumple.
7. **`docs/README.md` no lleva cifras de coste por documento**: caducan en cuanto se
   edita el fichero. Lo que se mide está en `node scripts/docs-metrics.js`.

## Alternativas descartadas

| Alternativa | Por qué no |
|---|---|
| Partir `FINDINGS.md` en un fichero por proveedor | Solo 5 de 33 secciones eran de un único proveedor: el resto es transversal y se duplicaría |
| Dejar las recetas en `METODOLOGIA.md` con un salto más | Obliga a abrir ~4 k tokens para leer ~1,3 k |
| Un sub-índice de recetas por área | Un segundo nivel de enrutado empeora la precisión (ver `METODOLOGIA.md` §2) |
| Mantener la skill solo en el perfil | La del repo se detecta sola en cualquier checkout y se versiona con el método |

## Consecuencias

- **A favor:** el enrutado `docs/README.md` + `docs/recetas.md` mide ~3,6 k tokens
  (`chars/4`: 1.814 + 1.763) frente a ~6,0 k del antiguo `docs/README.md` +
  `METODOLOGIA.md` (8.010 + 16.082 caracteres).
- **En contra:** hay un fichero más que mantener en sincronía con el README
  (`test-docs.js` ya comprueba que toda tarea del README tiene receta).
- **Riesgo:** que una copia de la skill en el perfil de otra máquina se quede con el
  texto antiguo. Se reinstala copiando el fichero del repo.

## Verificación

- Medición de enrutado y comprobación de enlaces y anclas de `docs/recetas.md`: ver el
  mensaje del commit que acompaña a este ADR.
- `node scripts/test.js` y el lint, en verde.
