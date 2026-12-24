# Recetas: qué cargar según la tarea

> **Para quién:** cualquier agente o persona que va a tocar algo y no sabe qué abrir.
> **Responde a:** qué documentos, y en qué orden, para cada tarea, y cuáles **no** hace falta abrir.
> **Verificado:** 2026-12-12 · cada enlace y ancla comprobado con un script de solo lectura; `scripts/test-docs.js` comprueba que existen y que toda tarea del README tiene fila.
> **No cubre:** dónde se escribe cada cosa y cómo se mantiene (eso es [METODOLOGIA.md §5](METODOLOGIA.md#5-dónde-va-cada-cosa) y [§7](METODOLOGIA.md#7-mantenimiento-el-bucle)).

"Leer" es en orden; "No hace falta" es tan importante como lo otro. `STATUS.md`,
`FINDINGS.md` y `historial.md` se leen **por secciones** (su tabla de secciones está al
principio). Si tocas código de una carpeta, empieza por su `AGENTS.md` local.

| Tarea | Leer (en orden) | No hace falta |
|---|---|---|
| **Retomar el repo tras otra sesión** | [STATUS.md](../STATUS.md): *Pendiente / siguiente* y *Decisiones que son del usuario* (la tabla de secciones del principio da la línea de cada una) | README entero, FINDINGS, el código, el historial |
| **Trabajar con otra sesión a la vez, traspasar o elegir modelo** | [sesiones-y-modelos.md](sesiones-y-modelos.md) + [STATUS.md](../STATUS.md): *Sesiones activas* (solo si vas a reservar un fichero) | FINDINGS, el código, el historial |
| **Saber qué hay publicado** | [STATUS.md · Versiones](../STATUS.md) o `git tag --sort=-v:refname` | Todo lo demás |
| **Ver las ideas pendientes y los hallazgos abiertos** | [ideas-y-hallazgos-2026-12-12.md](ideas-y-hallazgos-2026-12-12.md) | El código, `FINDINGS.md`, el historial |
| **Tocar `src/main`, `scripts` o `src/renderer`** | El `AGENTS.md` de esa carpeta: [src/main](../src/main/AGENTS.md) · [scripts](../scripts/AGENTS.md) (incluye la tabla de suites) · [src/renderer](../src/renderer/AGENTS.md) | Las otras dos carpetas, `STATUS.md` |
| **Bug de cuota o de credenciales de un proveedor** | [FINDINGS.md §1 y §2](../FINDINGS.md) (por secciones) + `src/main/providers/<id>.js` + `scripts/test-providers.js` | `src/renderer/`, pipeline, Android |
| **Añadir o cambiar un proveedor** | [desarrollo · Añadir un proveedor](desarrollo.md#añadir-un-proveedor-nuevo) + [FINDINGS.md §2](../FINDINGS.md) + `src/main/providers/index.js` | `STATUS.md` |
| **Tocar la tarjeta o la configuración** | [README · Uso diario y Ajustes](../README.md) + [panel.md](panel.md) + [src/renderer/AGENTS.md](../src/renderer/AGENTS.md) + `scripts/test-renderer.js` | `FINDINGS.md` |
| **La bandeja y el hover (icono, tooltip, posición)** | [panel · Comportamiento general de la app](panel.md#comportamiento-general-de-la-app-hover-clic-ventana-watchdog) + [panel · El tooltip nativo](panel.md#el-tooltip-nativo-de-la-bandeja-y-el-panel-2026-12-06) + `src/main/hover.js` · `src/main/tooltip.js` · `src/main/card.js` | `src/renderer/`, pipeline |
| **Empaquetado / `asar` / scripts del paquete** | [app-instalada · El paquete (asar)](app-instalada.md#el-paquete-asar-el-fallo-que-no-se-veía-en-desarrollo) + [desarrollo · Notas y límites](desarrollo.md#notas-y-límites) + `package.json` → `build` + `scripts/test-package.js` | Todo lo demás |
| **Conducir la app instalada desde un guion** | [app-instalada · Conducir la app instalada](app-instalada.md#conducir-la-app-instalada-desde-un-guion-2026-12-07) + [app-instalada · Guiones sueltos](app-instalada.md#guiones-sueltos-que-ya-funcionan) | `src/`, proveedores |
| **Instalar con el instalador NSIS (o el portable)** | [README · Instalación](../README.md) + [releases · Cómo se actualiza la app](releases.md#cómo-se-actualiza-la-app) + [historial · compatibilidad del instalador](historial.md#lo-último-compatibilidad-del-instalador-y-auto-actualización-2026-11-16-2200) | `src/`, proveedores |
| **Un error al arrancar o una actualización que falla** | `updater/update.log` (junto a la configuración) + [releases · Cuando la instalación falla](releases.md#cuando-la-instalación-falla) + [README · Problemas frecuentes](../README.md) + [FINDINGS.md §4](../FINDINGS.md) (puntos abiertos) + [historial · actualización automática](historial.md#actualización-automática-desde-la-app-2026-11-16-1845) | `src/renderer/`, proveedores |
| **La configuración guardada (`config.json`)** | [configuracion.md](configuracion.md) + [desarrollo · Hallazgos de la configuración guardada](desarrollo.md#hallazgos-de-la-configuración-guardada) + `src/main/config.js` | `src/renderer/`, pipeline |
| **Medir las cuotas de verdad (probe)** | [FINDINGS.md §3](../FINDINGS.md) (por secciones) + `npm run probe` + [app-instalada · Guiones sueltos](app-instalada.md#guiones-sueltos-que-ya-funcionan) | `src/` |
| **Resolver una credencial que no aparece** | [FINDINGS.md §2](../FINDINGS.md) (cascada) + [desarrollo · Cómo se autentican los proveedores](desarrollo.md#cómo-se-autentican-los-proveedores) + `src/main/credentials.js` + `scripts/test-credentials.js` | `src/renderer/`, pipeline |
| **Ramas, releases o pipeline** | [releases · Cómo se publica una versión](releases.md#cómo-se-publica-una-versión) + [AGENTS.md · Ramas y Releases](../AGENTS.md) + [scripts/AGENTS.md](../scripts/AGENTS.md) + `scripts/release.js` | `STATUS.md` |
| **Publicar una estable o migrar desde la anterior** | [migracion-estable.md](migracion-estable.md) (checklist §8) + [releases · Publicar la estable](releases.md#publicar-la-estable-el-job-commits-mira-el-rango-entero-del-push) + `scripts/test-migracion.js` | `src/renderer/`, proveedores |
| **Avisos de cuota, historial local, informe de errores y accesibilidad** | [README](../README.md) (esas cuatro secciones) + [desarrollo — Módulos de las features recientes](desarrollo.md#módulos-de-las-features-recientes) + [configuracion.md](configuracion.md) + [pruebas-manuales-2026-12-14.md](pruebas-manuales-2026-12-14.md) y [pruebas-manuales-2026-12-14b.md](pruebas-manuales-2026-12-14b.md) | `src/main/alerts.js`, `history.js`, `report.js` y `autostart.js` (y sus suites) | El resto de proveedores |
| **Actualizaciones (canal, aviso)** | [releases.md](releases.md) + [README · Actualizaciones](../README.md) + `src/main/updates.js` + `scripts/test-updates.js` | El resto de proveedores |
| **Comprobar una beta nueva a mano** | [pruebas-manuales](pruebas-manuales.md#antes-de-empezar) + si algo no cuadra, [pruebas-manuales · Si algo falla](pruebas-manuales.md#si-algo-falla) | El código, `STATUS.md`, `FINDINGS.md` |
| **Saber qué se comprobó a mano y con qué prueba** | [ronda-0036.md](ronda-0036.md) + [pruebas-manuales · Resumen](pruebas-manuales.md#resumen-para-rellenar) | El código |
| **Android** | [PLAN-ANDROID.md](../PLAN-ANDROID.md): es la excepción, el plan **se lee entero** | `src/main/hover.js`, `card.js` |
| **Revisión de código transversal** | [AGENTS.md · Reglas de la app](../AGENTS.md) + [decisions/0001](decisions/0001-documentacion-para-humanos-y-agentes.md) + el código | `STATUS.md` completo |
| **Documentar algo nuevo** | [METODOLOGIA §5](METODOLOGIA.md#5-dónde-va-cada-cosa) y [§6](METODOLOGIA.md#6-anatomía-de-un-documento) + [README.md](README.md) (el índice) | Todo lo demás |
| **Saber por qué se hizo una decisión ya cerrada** | [historial.md](historial.md): solo la sección que toca, con su tabla de secciones; si es durable, [decisions/](decisions/0003-docs-router-y-topes.md) | `STATUS.md`, `FINDINGS.md` |

> **La columna de la derecha importa tanto como la de la izquierda.** Sin ella, la receta
> solo sería una lista de lectura y el ahorro, pequeño.
