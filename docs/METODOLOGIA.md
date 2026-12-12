# Metodología: documentar para humanos y agentes, y cargar solo lo que toca

> **Para quién:** cualquier persona o agente que trabaje en este repositorio.
> **Responde a:** dónde se documenta cada cosa, cómo se encuentra, y **qué se carga para cada tarea** (y qué no).
> **Verificado:** 2026-11-16 · `npm test` (suite `scripts/test-docs.js`) · enlaces e índice comprobados.
> **No cubre:** el estado del proyecto (eso es [STATUS.md](../STATUS.md)) ni la semántica de los endpoints (eso es [FINDINGS.md](../FINDINGS.md)).

## 1. La regla de oro

**Todo lo que se aprende trabajando se documenta**, en `docs/`, en un formato que
sirva igual a un humano y a un agente. Lo que no está escrito no existe para la
siguiente sesión: se vuelve a descubrir, y se paga dos veces (tiempo y cuota).

La regla, en cinco puntos:

1. **Se escribe al terminar, no "cuando haya tiempo"**: el hallazgo, la decisión y
   los números medidos, con su fecha.
2. **Un dato, un sitio** (ver §5). Copiarlo en dos documentos garantiza que uno de
   los dos mienta dentro de un mes.
3. **El índice manda**: un documento que no está en [README.md](README.md) no se
   encuentra y, por tanto, no se carga.
4. **Se escribe para que se pueda cargar por partes**: un H1, un resumen de una
   línea, secciones con H2 y tablas; sin rollo introductorio.
5. **Cargar es una decisión, no un accidente**: primero la receta de la tarea
   (§4), luego el documento, luego la sección. Nunca "abrir los cinco .md por si acaso".

## 2. Por qué así (lo que dice la evidencia de 2026)

Nada de esto es estética. Cada regla de arriba viene de un resultado medido:

| Técnica / hallazgo | Qué se midió | Cómo se aplica aquí |
|---|---|---|
| **`AGENTS.md` corto y escrito a mano** ([spec 2026](https://www.morphllm.com/agents-md-guide), [2.500 repos de GitHub](https://github.blog/ai-and-ml/github-copilot/how-to-write-a-great-agents-md-lessons-from-over-2500-repositories/)) | Con un `AGENTS.md` útil: **−28,6 % de tiempo** y **−16,6 % de tokens** (124 PRs, Codex). Autogenerado y **duplicando el README**: **+23 % de coste** y algo menos de éxito | `AGENTS.md` es un **puntero con reglas**, no un manual. Nada que ya diga el README |
| **"Context rot": la atención es finita** ([Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)) | A más tokens en la ventana, peor recuperación de lo que hay dentro, en todos los modelos | El objetivo es el **conjunto mínimo de tokens con señal**: índice primero, resto just-in-time |
| **Divulgación progresiva: basta un nivel** ([REALM 2026, ∞Bench](https://aclanthology.org/2026.realm-1.14/)) | Un nivel (descripción → documento) degrada poco al crecer el corpus; un **segundo nivel de enrutado nunca ayuda y a veces rompe** | `docs/README.md` → documento. **Sin sub-índices** ni cadenas de tres saltos |
| **`llms.txt` v2** ([spec](https://llmstxt.org/)) | Formato: H1 + blockquote con el resumen + listas de enlaces con una nota + sección **Optional** para lo secundario | Es el formato del índice (§3) y el de la cabecera de cada documento (§6) |
| **Diátaxis** (4 cuadrantes: tutorial, cómo-se-hace, referencia, explicación) | Un documento con dos propósitos no sirve para ninguno | Cada documento declara **un** propósito en su cabecera |
| **Recuperación "just in time"** ([Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)) | Rutas y nombres son identificadores ligeros; cargar el detalle al necesitarlo gana a precargarlo | `grep` y `read` con `offset`/`limit` antes que volcar un fichero entero (§3) |

## 3. Los tres niveles de carga

| Nivel | Qué es | Coste | Cuándo |
|---|---|---|---|
| **T0 · índice** | [docs/README.md](README.md): qué documento responde a qué | ~800 tokens | Siempre que haya que buscar algo. Es barato: se lee entero |
| **T1 · documento** | Un `.md` de `docs/` o de la raíz | ~1–3 k tokens | Cuando la receta de la tarea lo pide. Se lee entero **solo** si es corto (< 300 líneas) |
| **T2 · sección** | `grep` del H2 que toca + `read` con `offset`/`limit` | ~200–600 tokens | Documentos largos (`STATUS.md` tiene más de 750 líneas: **nunca se lee entero**) |

**Reglas duras de carga:**

- Un documento de `docs/` **no pasa de 300 líneas**. Si crece, se parte por
  propósito (y se indexan las dos partes). `test-docs.js` lo comprueba.
- `STATUS.md`, `FINDINGS.md` y `PLAN-ANDROID.md` se leen **por secciones**: se
  busca el H2 con `grep '^## '` y se lee ese rango.
- **No se cargan a la vez** dos documentos que dicen lo mismo. Si pasa, uno de los
  dos sobra: se borra o se enlaza.
- Antes de escribir, se carga **lo mínimo**: la receta + el documento que se va a
  tocar. El resto, si hace falta, después.

## 4. Recetas: qué cargar según la tarea

Esta es la tabla que evita abrir medio repositorio para un cambio de tres líneas.
"Leer" es en orden; "no hace falta" es tan importante como el resto.

| Tarea | Leer (en orden) | No hace falta |
|---|---|---|
| **Retomar el repo tras otra sesión** | [STATUS.md](../STATUS.md): *Sesiones activas*, *Pendiente / siguiente* y *Decisiones del usuario* (el índice de secciones del principio da la línea de cada una) | README entero, FINDINGS, el código, el historial |
| **Saber qué hay publicado** | [STATUS.md § Versiones](../STATUS.md) o `git tag --sort=-v:refname` | Todo lo demás |
| **Ver las ideas pendientes y los hallazgos abiertos** | [ideas-y-hallazgos-2026-12-12.md](ideas-y-hallazgos-2026-12-12.md) | El código, `FINDINGS.md`, el historial |
| **Bug de cuota o de credenciales de un proveedor** | [FINDINGS.md §1–§2](../FINDINGS.md) + `src/main/providers/<id>.js` + `scripts/test-providers.js` | `src/renderer/`, pipeline, Android |
| **Añadir o cambiar un proveedor** | [desarrollo § Añadir un proveedor](desarrollo.md#añadir-un-proveedor-nuevo) + [FINDINGS.md §2](../FINDINGS.md) + `src/main/providers/index.js` | `STATUS.md` |
| **Tocar la tarjeta o la configuración** | [README § Uso diario y § Ajustes](../README.md) + [panel](panel.md) + `src/renderer/` + `scripts/test-renderer.js` | `FINDINGS.md` |
| **La bandeja y el hover (icono, tooltip, posición)** | [AGENTS.md § Reglas de la app](../AGENTS.md) + `src/main/hover.js` · `src/main/tooltip.js` · `src/main/card.js` + [FINDINGS.md §5](../FINDINGS.md) (comportamiento de la app) | `src/renderer/`, pipeline |
| **Empaquetado / `asar` / scripts del paquete** | [desarrollo § Notas y límites](desarrollo.md#notas-y-límites) + `package.json` → `build` + `scripts/test-package.js` + [FINDINGS.md §6](../FINDINGS.md) (el fallo del asar) | Todo lo demás |
| **Instalar con el instalador NSIS (o el portable)** | [README § Instalación](../README.md) + [releases.md § Cómo se actualiza la app](releases.md#cómo-se-actualiza-la-app) + [FINDINGS.md §6](../FINDINGS.md) + el historial de la app instalada en [docs/historial.md](historial.md) | `src/`, proveedores |
| **Un error al arrancar o una actualización que falla** | `updater/update.log` (el log de la actualización, junto a la configuración) + [releases.md § Cuando la instalación falla](releases.md#cuando-la-instalación-falla) + [README § Problemas frecuentes](../README.md) + [FINDINGS.md §4](../FINDINGS.md) + [docs/historial.md](historial.md) | `src/renderer/`, proveedores |
| **La configuración guardada (`config.json`)** | [desarrollo § La configuración guardada](desarrollo.md#la-configuración-guardada) (el JSON de ejemplo) + `src/main/config.js` + [FINDINGS.md §5](../FINDINGS.md) | `src/renderer/`, pipeline |
| **Medir las cuotas de verdad (probe)** | [FINDINGS.md §3](../FINDINGS.md) + `npm run probe` + [FINDINGS.md §9](../FINDINGS.md) (los guiones sueltos) | `src/` |
| **Resolver una credencial que no aparece** | [FINDINGS.md §2](../FINDINGS.md) (cascada) + [desarrollo § Cómo se autentican los proveedores](desarrollo.md#cómo-se-autentican-los-proveedores) + `src/main/credentials.js` + `scripts/test-credentials.js` | `src/renderer/`, pipeline |
| **Ramas, releases o pipeline** | [releases.md § Cómo se publica una versión](releases.md#cómo-se-publica-una-versión) + [AGENTS.md § Ramas y Releases](../AGENTS.md) + `scripts/release.js` | `STATUS.md` |
| **Publicar una estable o migrar desde la anterior** | [docs/migracion-estable.md](migracion-estable.md) (checklist §8) + `scripts/test-migracion.js` + `scripts/fixtures/v1.0.0/` | `src/renderer/`, proveedores |
| **Actualizaciones (canal, aviso)** | [releases.md](releases.md) + [README § Actualizaciones](../README.md) + `src/main/updates.js` + `scripts/test-updates.js` | El resto de proveedores |
| **Comprobar una beta nueva a mano** | [pruebas-manuales](pruebas-manuales.md#antes-de-empezar) + si algo no cuadra, [pruebas-manuales § Si algo falla](pruebas-manuales.md#si-algo-falla) | El código, `STATUS.md`, `FINDINGS.md` |
| **Saber qué se ya comprobó a mano y con qué prueba** | [ronda-0036.md](ronda-0036.md) (la ronda de la 0036) + [pruebas-manuales](pruebas-manuales.md#resumen-para-rellenar) (la tabla) | El código |
| **Android** | [PLAN-ANDROID.md](../PLAN-ANDROID.md) — es la excepción: el plan **se lee entero** | `src/main/hover.js`, `card.js` |
| **Revisión de código transversal** | [AGENTS.md § Reglas de la app](../AGENTS.md) + [decisions/0001](decisions/0001-documentacion-para-humanos-y-agentes.md) + el código | `STATUS.md` completo |
| **Documentar algo nuevo** | [§5](#5-dónde-va-cada-cosa) y [§6](#6-anatomía-de-un-documento) de este documento + [README.md](README.md) | Todo lo demás |
| **Saber por qué se hizo una decisión ya cerrada** | [docs/historial.md](historial.md) (por secciones, con su índice) | `STATUS.md`, `FINDINGS.md` |

> **La columna de la derecha importa tanto como la de la izquierda.** "No hace falta"
> es lo que hace que la carga selectiva funcione: sin ella, la receta solo sería una
> lista de lectura y el ahorro sería pequeño.

## 5. Dónde va cada cosa

Un dato, un sitio. Si dudas, esta tabla decide:

| Tipo de conocimiento | Sitio | Formato |
|---|---|---|
| Cómo se usa la app (humano) | [README.md](../README.md) | Guía + tablas |
| Regla de trabajo, ramas, releases, coordinación entre sesiones | [AGENTS.md](../AGENTS.md) | Reglas cortas |
| Estado del proyecto **ahora** (qué está publicado, qué está a medias) | [STATUS.md](../STATUS.md) | Instantánea con fecha |
| Historial por fases (qué se hizo y por qué, ya cerrado) | [docs/historial.md](historial.md) | Cronología con índice de secciones |
| Endpoint, credencial, semántica de un proveedor, cifras medidas | [FINDINGS.md](../FINDINGS.md) | Referencia |
| Decisión durable con alternativa descartada | `docs/decisions/NNNN-*.md` | ADR |
| Método, convención o procedimiento del repo | `docs/*.md` | Explicación o cómo-se-hace |
| Plan de algo que aún no existe | `PLAN-*.md` (raíz) | Plan con fases |

**Nunca** se duplica un dato de un sitio en otro: se enlaza. El índice tiene que
reflejar ese reparto sin repetirlo.

## 6. Anatomía de un documento

Todo documento de `docs/` empieza así (la cabecera es lo que permite decidir si
se carga **sin** cargarlo):

```markdown
# Título: qué resuelve

> **Para quién:** humanos y agentes que ...
> **Responde a:** la pregunta concreta ...
> **Verificado:** 2026-11-16 · cómo se comprobó (suite, comando, medición).
> **No cubre:** lo que no está aquí y dónde está.
```

Y después:

- **Una sola materia** (Diátaxis): referencia *o* cómo-se-hace *o* explicación.
  Si hacen falta dos, son dos documentos.
- **H2 con nombre de pregunta** ("¿Cómo se calcula el color?", no "Consideraciones").
- **Tabla** cuando hay tres o más elementos comparables; **lista** para pasos.
- **Enlaces relativos** (`../README.md`, `decisions/0001-...md`): funcionan en el
  repo, en GitHub y en un agente. `test-docs.js` comprueba que existen.
- **Fechas absolutas** (`2026-11-16`), nunca "ayer" ni "la semana pasada".
- Nombres en `kebab-case` y sin numerar salvo los ADR (el orden lo da el índice).

## 7. Mantenimiento: el bucle

Al terminar cualquier tarea, cuatro pasos. Cuestan dos minutos y ahorran una
sesión entera:

1. **Escribe** el hallazgo o la decisión en su sitio (§5), con la fecha y cómo se
   verificó.
2. **Enlázalo** desde [docs/README.md](README.md) si es un documento nuevo, o
   desde el documento que ya lo cubre si es una sección.
3. **Pasa `npm test`**: `scripts/test-docs.js` falla si hay un enlace roto, si un
   documento de `docs/` no está en el índice, si falta la cabecera, si un documento
   se pasa de 300 líneas (salvo `historial.md`, que es de archivo), si el índice de
   secciones de un documento largo no cuadra con sus títulos, o si una tarea del
   README se queda sin receta.
4. **Commit `docs:`**. No publica release (no es de la app) y deja el
   conocimiento en el historial, que es donde lo encuentran las otras sesiones.

**Cuándo un documento se borra o se funde:** cuando su contenido ya vive en otro
sitio, o cuando deja de ser cierto y no hay forma de re-verificarlo. Un documento
que miente es peor que no tenerlo. Lo que es estado (`STATUS.md`) **caduca**: no
se copia a `docs/`; se decide (ADR) o se documenta el método.

## 8. Cómo lo usa un agente (DSH)

- **La skill `usagia-docs` es el disparador**: vive en el perfil (`~/.dsh/skills/usagia-docs/`)
  y su `description` dice **cuándo** activarla ("qué leer", "documentar esto", "qué ficheros
  tocar"). El catálogo de skills solo trae `name` + `description`, así que una `description`
  vaga equivale a una skill que nunca se activa.
- **La skill no repite el método**: su cuerpo solo apunta al índice y a la receta (§4). El
  contenido vive aquí, en un solo sitio.
- **`AGENTS.md` es el puntero de arranque**, no el contenido: dice dónde está el
  índice y las reglas que no se pueden deducir del código.
- **Un nivel de índice, no dos**: `AGENTS.md` → [docs/README.md](README.md) →
  documento. Añadir un índice de índices empeora la precisión (§2).
- **`grep` y `read` con `offset`/`limit`** antes que volcar: es el T2 del §3, y es
  lo que evita gastar la ventana en `STATUS.md` cuando se buscaba una cifra. Los
  documentos largos llevan **tabla de secciones** al principio, con la línea de cada
  una: se regenera con `node scripts/docs-metrics.js --fix <fichero>`.

## 9. Cómo se mide (y por qué hay un script)

El ahorro se **mide**, no se supone:

```bash
node scripts/docs-metrics.js            # ficheros, ahorro por tarea, media y peor caso
node scripts/docs-metrics.js --index F  # imprime el índice de secciones de un fichero
node scripts/docs-metrics.js --fix F    # reescribe ese índice dentro del fichero
```

El criterio es `chars/3,6` (español técnico). El **porcentaje de ahorro no depende del
divisor** (se aplica igual a los dos lados): los absolutos son aproximados, el ratio es
exacto.

**Línea base (2026-11-16 18:50, después de partir `STATUS.md`):**

| | Antes (raíz entera) | Ahora (receta) | Ahorro |
|---|---|---|---|
| Media de 12 tareas | 22.338 tok | 2.935 tok | **87 %** |
| Peor caso (Android, plan entero) | 29.955 tok | 9.637 tok | 68 % |
| Retomar tras otra sesión | 21.646 tok | 3.051 tok | 86 % |

Antes de partir `STATUS.md` (1.078 líneas), la raíz costaba **34.132 tokens** y el peor
caso de "retomar" era del 75 %. Partir el fichero en estado + historial, y compactar
la tabla de sesiones y la cola de la revisión, es lo que sube ese caso.

**Este script no entra en `npm test`**: depende del contenido de `STATUS.md`, que cambia
con cada sesión. Una prueba que se rompe cada vez que otra sesión actualiza el estado no
sirve de red de seguridad. Lo que sí entra es `scripts/test-docs.js`, que comprueba la
**forma** (enlaces, índice, cabeceras, tamaño, índice de secciones y cobertura de recetas).

## 10. Qué **no** es esto

- **No es un RAG ni una wiki**: no hay embeddings ni servidor. Son ficheros
  versionados con un índice que cabe en la ventana.
- **No es un diario**: el historial del trabajo está en los commits y en
  `STATUS.md`. En `docs/` va lo que seguirá siendo cierto dentro de un mes.
- **No es documentación de usuario**: el manual de la app es
  [README.md](../README.md); esto es cómo se trabaja en el repo.
