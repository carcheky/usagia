---
name: usagia-docs
description: Use when you need to know WHAT TO READ or WHERE TO WRITE documentation in the Usagia repo, or when you are asked to "documentar" something, "qué leer", "qué ficheros tocar", "qué documenta esta tarea", or to write a decision, a procedure or a finding. Also use before adding a file to docs/ (it must be linked from the index), before editing STATUS.md or FINDINGS.md (they are read by sections), and when you need to measure the documentation token cost. Points at the index and the per-task recipes; it does not repeat them.
---

# Documentación de Usagia: qué leer y dónde escribir

Este repo tiene **un índice** y **un método de carga selectiva**. La skill es solo el
**disparador**: el contenido vive en los documentos, y aquí están los punteros.

## 1. Qué leer

Busca tu tarea en `docs/recetas.md` (cada fila: qué leer y qué **no** hace falta). Si no
sabes qué documento responde a qué, el índice es `docs/README.md`.

```
docs/recetas.md   -> receta de tu tarea (leer / no leer)
docs/README.md    -> índice: qué documento responde a qué
```

**No abras los documentos de la raíz enteros** (`README`, `STATUS`, `FINDINGS`): la receta
dice qué sección.

## 2. Documentos largos: por secciones

`STATUS.md`, `FINDINGS.md` y `docs/historial.md` llevan al principio una **tabla de
secciones** (H2 → línea). Usa `read` con `offset`/`limit` sobre el rango que te interesa.

Si la tabla ha caducado (una sección nueva, una línea que se movió), se regenera con:

```powershell
node scripts/docs-metrics.js --fix STATUS.md
node scripts/docs-metrics.js --fix FINDINGS.md
node scripts/docs-metrics.js --fix docs/historial.md
```

## 3. Dónde escribir

Un dato, un sitio: la tabla está en `docs/METODOLOGIA.md` §5, y el formato de cada
documento en §6. Un documento nuevo en `docs/` **se enlaza** desde `docs/README.md`: si no,
`scripts/test-docs.js` falla.

## 4. Al terminar una tarea

1. Escribe el hallazgo en su sitio, con **fecha** y **cómo se verificó**.
2. Enlázalo desde el índice o desde el documento que ya lo cubre.
3. `npm test` (incluye `scripts/test-docs.js`).
4. Commit `docs:`.

## 5. Medir el ahorro

```powershell
node scripts/docs-metrics.js
```

No entra en `npm test` a propósito: depende del estado del proyecto, que cambia con cada sesión.

## 6. Lo que esta skill NO hace

- No repite el método: si una regla está aquí y en `docs/METODOLOGIA.md`, es un defecto.
- No es el índice ni las recetas ni el estado: son `docs/README.md`, `docs/recetas.md` y `STATUS.md`.
