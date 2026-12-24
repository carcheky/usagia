# Documentación de Usagia

> **Para quién:** humanos y agentes que llegan al repo sin saber qué leer.
> **Responde a:** qué documento contesta a qué, y en qué orden cargarlos.
> **Verificado:** 2026-12-12 · `npm test` comprueba que este índice enlaza todos los documentos.
> **No cubre:** las reglas de carga ni el reparto de conocimiento, que están en [METODOLOGIA.md](METODOLOGIA.md).
>
> Se carga **solo** el documento que la tarea pida.

## Cómo se lee esto (30 segundos)

1. Busca tu tarea en [recetas.md](recetas.md): cada fila dice qué leer y qué no.
2. Carga **esos** documentos, en ese orden. Si son largos, por secciones (`grep '^## '` y `read` con `offset`).
3. Si escribes algo nuevo, [§5](METODOLOGIA.md#5-dónde-va-cada-cosa) dice dónde va y [§7](METODOLOGIA.md#7-mantenimiento-el-bucle) cómo cerrar el bucle.

## Documentos

| Documento | Responde a | Cuándo cargarlo |
|---|---|---|
| [recetas.md](recetas.md) | Qué leer, en orden, para cada tarea (y qué no hace falta abrir) | **Primero**, antes de abrir nada más |
| [METODOLOGIA.md](METODOLOGIA.md) | Dónde se documenta cada cosa, por qué así, cómo se mide el ahorro | Al empezar a documentar, al elegir qué leer, o si dudas de qué leer |
| [historial.md](historial.md) | Qué se hizo y por qué, fase por fase (lo ya cerrado) | Solo si necesitas el porqué de una decisión pasada. **Por secciones** |
| [migracion-estable.md](migracion-estable.md) | Qué cambia y qué se migra al pasar de la estable v1.0.0 a la siguiente; checklist para publicarla y volver atrás | Antes de fusionar `beta` en `main`, al redactar las notas de la estable o al tocar `config.json`/instalador/actualizador |
| [decisions/0001](decisions/0001-documentacion-para-humanos-y-agentes.md) | Por qué la documentación vive en `docs/` con índice y carga selectiva (y qué alternativas se descartaron) | Al cuestionar o cambiar el esquema documental |
| [decisions/0002](decisions/0002-skill-y-reparto-del-contexto.md) | Por qué hay una skill y por qué el estado se separa del historial (en parte sustituida por 0003) | Al tocar la skill, `STATUS.md` o el reparto de documentos |
| [decisions/0003](decisions/0003-docs-router-y-topes.md) | Por qué `AGENTS.md` es un router, las recetas están aparte y hay topes de tamaño por fichero | Al cambiar el reparto o los topes de la documentación |
| [auditoria-2026-12-07.md](auditoria-2026-12-07.md) | Auditoría externa de la rama `beta`: hallazgos AUD-01..14 con su gravedad, evidencia y estado (cerrado o pendiente) | Al corregir un hallazgo, al revisar la seguridad o antes de publicar una estable |
| [auditoria-2026-12-07-cierre.md](auditoria-2026-12-07-cierre.md) | Qué se corrigió de esa auditoría (commit, antes y después por ID), qué queda pendiente y la custodia y rotación de la clave de firma de las actualizaciones | Antes de subir `beta`, antes de publicar una estable o al tocar el actualizador o la clave |
| [pruebas-manuales-2026-12-14.md](pruebas-manuales-2026-12-14.md) | Ronda M-01…M-24: avisos, iniciar con Windows, informe de errores, historial, accesibilidad y los restos sin comprobar | Al instalar la primera beta con S1/S3/S6/S11 |
| [pruebas-manuales-2026-12-14b.md](pruebas-manuales-2026-12-14b.md) | Ronda N-01..N-21: proveedores OpenRouter y Moonshot, copiar resumen, exportar historial, gráfica de 24 h, colores del icono, vista compacta y atajo global | Al instalar la primera beta con S4/S5/S3b/S7/S10/S8b |
| [configuracion.md](configuracion.md) | Esquema de `config.json`: cada clave, su valor por defecto y cómo se sanea | Al tocar la configuración guardada o añadir una clave |
| [pruebas-manuales.md](pruebas-manuales.md) | Qué comprobar a mano al instalar una beta, en orden, con tabla para rellenar y qué enviar si falla | Al instalar una beta, o al cambiar algo que se ve en la app (para actualizar su comprobación) |
| [ronda-0036.md](ronda-0036.md) | Qué se comprobó en la beta 0036 y con qué prueba, y lo que la ronda destapó | Al publicar la estable, al revisar qué está verificado a mano o al automatizar otra ronda |
| [ideas-y-hallazgos-2026-12-12.md](ideas-y-hallazgos-2026-12-12.md) | Las ideas de features que hay sobre la mesa y los hallazgos de calidad abiertos, con su evidencia y el orden recomendado | Al decidir qué se hace después de la estable, o antes de empezar una idea concreta |
| [viabilidad-ideas-2026-12-14.md](viabilidad-ideas-2026-12-14.md) | Veredicto de viabilidad y esfuerzo real de las ideas S1–S12, los endpoints de S4 por proveedor, las dependencias, el orden recomendado y el MVP de S1 | Antes de empezar cualquiera de las ideas S1–S12 |
| [README.md](../README.md) | Para personas: qué es la app, cómo se instala, cómo se usa a diario, cuentas, ajustes, actualizaciones y problemas frecuentes | Al tocar lo que ve el usuario (textos, gestos, ajustes) |
| [desarrollo.md](desarrollo.md) | Arrancar desde el código, cascada de credenciales, puntero al esquema de `config.json`, cómo añadir un proveedor, estructura, empaquetado | Al tocar el código de la app o un proveedor |
| [panel.md](panel.md) | Detalles finos del panel: abrir/cerrar, subirlo si está tapado, chincheta, animación, recolocación | Al tocar el comportamiento del panel |
| [releases.md](releases.md) | Cómo se publican las versiones (pipeline), qué binario se actualiza solo, qué pasa si la instalación falla, canales | Al tocar el pipeline o depurar una actualización |
| [app-instalada.md](app-instalada.md) | El paquete (asar, fusibles, scripts desempaquetados), cómo conducir la app instalada desde un guion y guiones sueltos | Al tocar el empaquetado o comprobar la app instalada |
| [sesiones-y-modelos.md](sesiones-y-modelos.md) | Cómo se coordinan varias sesiones en el repo, cuándo y cómo se traspasa, cómo se comprueba la cuota y qué modelo usar para cada tarea | Al trabajar con otra sesión a la vez, al traspasar o al delegar en subagentes |
| [scripts/AGENTS.md](../scripts/AGENTS.md) | Qué fija cada suite `scripts/test-*.js`, cuándo tocarla y cómo añadir una; PowerShell y borrado; reglas de `scripts/release.js` | Al añadir, tocar o buscar una prueba, o al tocar scripts o el pipeline |
| [AGENTS.md](../AGENTS.md) | Reglas de trabajo: ramas, releases, pruebas, coordinación entre sesiones | Antes de commitear, tocar el pipeline o compartir ficheros |
| [STATUS.md](../STATUS.md) | Qué está publicado, qué está a medias, qué toca después *(caduca: mirar la fecha)* | Al retomar el repo o antes de tocar algo reservado |
| [FINDINGS.md](../FINDINGS.md) | Endpoints, credenciales y semántica de cada proveedor; cifras medidas *(fuente única de verdad)* | Al tocar un proveedor, una cuota o una credencial |
| [PLAN-ANDROID.md](../PLAN-ANDROID.md) | El plan de Android: arquitectura, fases, firma y pipeline | Solo si la tarea es Android (es la excepción: se lee entero) |

## Decisiones (ADR)

- [0001 · Documentar para humanos y agentes, en `docs/`, con carga selectiva](decisions/0001-documentacion-para-humanos-y-agentes.md) — 2026-11-16, aceptada.
- [0002 · La skill del método y el reparto del contexto](decisions/0002-skill-y-reparto-del-contexto.md) — 2026-11-16, aceptada (sustituida en parte por 0003).
- [0003 · Router corto, recetas aparte y topes de tamaño](decisions/0003-docs-router-y-topes.md) — 2026-12-12, aceptada.

Los cambios de **comportamiento** de la app se especifican aparte, con OpenSpec:
[`openspec/specs/documentacion/spec.md`](../openspec/specs/documentacion/spec.md) es la
spec de este método, y [`openspec/`](../openspec/README.md) guarda las propuestas.

## La skill del método

`usagia-docs` ([`.agents/skills/usagia-docs/SKILL.md`](../.agents/skills/usagia-docs/SKILL.md)):
solo el disparador; apunta a [recetas.md](recetas.md) y a [METODOLOGIA.md](METODOLOGIA.md).
## Optional

Lo que un agente puede saltarse si va justo de contexto:

- El historial (`git log --oneline`, [historial.md](historial.md)) sirve para entender cómo se
  llegó aquí, no para cambiar una línea.
- Las cifras de `FINDINGS.md` §3 están fechadas: si la tarea no depende de un número
  exacto, no hace falta re-medirlas.
- Las notas de entorno de las pruebas (GPU, `ELECTRON_RUN_AS_NODE`, sandbox) están en
  `AGENTS.md` y `STATUS.md`; solo se cargan al ejecutar la app de verdad.
