# OpenSpec en Usagia

Este directorio sigue el patrón **OpenSpec** ([openspec.dev](https://openspec.dev/), Fission-AI)
con el **CLI instalado** (`npm i -g @fission-ai/openspec`, sin dependencias en el repo: nada
que instalar para leer o escribir una propuesta). El esquema activo es `spec-driven`
([`config.yaml`](config.yaml)).

## Para quién / Responde a / Verificado

- **Para quién:** cualquier sesión o persona que vaya a cambiar el comportamiento de la app.
- **Responde a:** dónde se especifica un cambio antes de tocar `src/`.
- **Verificado:** 2026-12-07 (estructura con CLI; cambios vivos: *onboarding de cuentas*, de
  otra sesión, y *cuenta-atras*, pendiente de comprobación manual; el resto, archivado).
- **No cubre:** la documentación del proyecto (eso vive en [`docs/`](../docs/README.md)), el
  estado del proyecto ([`STATUS.md`](../STATUS.md)) ni los hechos medidos
  ([`FINDINGS.md`](../FINDINGS.md)).

## Estructura

```
openspec/
├── config.yaml                  # esquema (spec-driven) y contexto del proyecto
├── specs/                       # Verdad canónica (una carpeta por capacidad)
│   └── <capacidad>/spec.md      # Requisitos SHALL + escenarios WHEN/THEN
└── changes/                     # Propuestas
    ├── <fecha>-<id>/            # Activa
    │   ├── proposal.md           # Por qué + qué cambia + impacto
    │   ├── design.md             # Cómo (decisiones y alternativas)
    │   ├── tasks.md              # Pasos numerados, cada uno con su prueba
    │   └── specs/<capacidad>/spec.md   # Delta: ADDED / MODIFIED / REMOVED
    └── archive/                  # Cerradas (histórico inmutable; no se borra)
        └── <fecha>-<id>/
```

## Flujo

```bash
openspec new change <id>          # crea la carpeta del cambio
openspec instructions <artefacto> --change <id> --json   # qué escribir y con qué plantilla
openspec validate <id> --strict   # comprueba proposal/specs/design/tasks
# ... implementar ...
openspec archive <id>             # fusiona el delta en specs/ y mueve el cambio a archive/
```

1. Se escribe `changes/<fecha>-<id>/proposal.md` antes de tocar `src/`.
2. Se escriben `tasks.md` (pasos verificables) y, si el cambio toca requisitos, el **delta**
   `specs/<capacidad>/spec.md`.
3. Al implementar, una tarea = un commit (`feat:`/`fix:` con su prueba, como manda
   [`AGENTS.md`](../AGENTS.md)).
4. Al cerrar, el delta se **fusiona** en `specs/<capacidad>/spec.md` y la carpeta del cambio se
   mueve a `changes/archive/`.

## Cambios vivos

| Cambio | Qué | Estado |
|---|---|---|
| [2026-11-16-onboarding-cuentas](changes/2026-11-16-onboarding-cuentas/proposal.md) | Conectar las cuentas sin adivinar | Propuesta (otra sesión) |
| [2026-12-07-cuenta-atras](changes/2026-12-07-cuenta-atras/proposal.md) | La cabecera del panel cuenta atrás hasta la siguiente actualización | **Activo**: implementado en `beta`; **no se archiva** hasta la comprobación manual del usuario (4.1: cuenta atrás a la vista y panel fuera de Alt+Tab) |
| [2026-12-07-panel-ventana-normal](changes/archive/2026-12-07-panel-ventana-normal/proposal.md) | Sin chincheta el panel es una ventana normal, activable, que cualquier otra puede tapar | **Archivado** (2026-12-07); spec `panel-uso`; comprobado a mano en la beta 0032; Alt+Tab/barra de tareas (5.2), parte de la 5.3 y la 5.4, **sin verificar** |
| [2026-12-06-panel-movible-fijo](changes/archive/2026-12-06-panel-movible-fijo/proposal.md) | El panel se abre y se cierra con clic, se arrastra con posición guardada, chincheta y autocierre a los 10 s | **Archivado** (2026-12-06); specs `panel-uso` y `ajustes-actualizaciones`; arrastre y autocierre comprobados a mano; el reinicio (4.4) queda **sin verificar** |
| [2026-12-06-refresco-rapido](changes/archive/2026-12-06-refresco-rapido/proposal.md) | Doble clic en ↻ alterna un refresco rápido cada 30 s, con el botón marcado y persistente | **Archivado** (2026-12-06); spec `panel-uso`; doble clic real comprobado a mano (2.4) |
| [2026-12-06-destello-previo-animacion](changes/archive/2026-12-06-destello-previo-animacion/proposal.md) | Los datos que van a animarse destellan 700 ms antes de moverse y la animación dura 3,6 s | **Archivado** (2026-12-06); spec `panel-uso`; destello comprobado a mano (3.2) |
| [2026-12-06-claude-renovar-token](changes/archive/2026-12-06-claude-renovar-token/proposal.md) | Renovar el token caducado de Claude con `claude -p "/usage"` | **Archivado** (2026-12-06); verificado con la app real; spec `claude-credenciales` |
| [2026-12-06-panel-refresco-intensidad](changes/archive/2026-12-06-panel-refresco-intensidad/proposal.md) | Panel de uso: refresco a 30 s, cierre a 6 s, datos viejos primero, %/h y tooltip fuera de en medio | **Archivado** (2026-12-06) con la 4.3 **sin verificar en Windows real**; spec `panel-uso` |
| [2026-12-06-boton-instalar-actualizacion](changes/archive/2026-12-06-boton-instalar-actualizacion/proposal.md) | El botón de instalar solo sale si hay una actualización lista | **Archivado** (2026-12-06); spec `ajustes-actualizaciones` |
| [2026-12-06-destacar-durante-la-animacion](changes/archive/2026-12-06-destacar-durante-la-animacion/proposal.md) | Los datos que se animan se destacan mientras se mueven | **Archivado** (2026-12-06) con la 3.1 (comprobación visual) **sin verificar**; spec `panel-uso` |
| [2026-12-06-debug-comprobar-actualizaciones-al-mostrar-el-panel](changes/archive/2026-12-06-debug-comprobar-actualizaciones-al-mostrar-el-panel/proposal.md) | En modo debug, se comprueban actualizaciones cada vez que se muestra el panel | **Archivado** (2026-12-06); el enganche en la app real queda **sin verificar**; spec `ajustes-actualizaciones` |
| [2026-12-06-barras-estrechas-durante-la-actualizacion](changes/archive/2026-12-06-barras-estrechas-durante-la-actualizacion/proposal.md) | La barra ocupa todo el ancho util de la tarjeta y no se estrecha al actualizarse | **Archivado** (2026-12-06); el relleno arranca en el 10 % y el valor no se recorta; medido: barra 350 px estable (antes 132 px en reposo y 84,7 px durante la actualizacion); ancho completo comprobado a mano; el scroll con muchas métricas queda **sin verificar**; spec `panel-uso` |
| [2026-12-06-clic-sube-panel-tapado](changes/archive/2026-12-06-clic-sube-panel-tapado/proposal.md) | Clic en el icono con el panel tapado: lo sube (también con chincheta); a la vista, lo cierra; detector de un `powershell.exe` por clic | **Archivado** (2026-12-06); spec `panel-uso`; el clic en el icono comprobado a mano; con chincheta y ventana siempre encima (4.4) queda **sin verificar** |
| [2026-12-06-canal-auto-mismo-tipo](changes/archive/2026-12-06-canal-auto-mismo-tipo/proposal.md) | `auto` sigue el tipo de la instalada, `sameCode` fuera, y cambiar de canal descarga la última de ese canal (aunque sea bajada) | **Archivado** (2026-12-06); spec `ajustes-actualizaciones`; una bajada real con el instalador (3.6) queda **sin verificar** |
| [2026-12-06-orden-proveedores](changes/archive/2026-12-06-orden-proveedores/proposal.md) | Orden de las cuentas con ▲▼ en Configuración = orden del panel, tooltip y menú | **Archivado** (2026-12-06); specs `ajustes-cuentas` (nueva) y `panel-uso`; comprobado a mano en Windows (3.3) |
| [2026-12-06-tooltip-ventana-por-cuenta](changes/archive/2026-12-06-tooltip-ventana-por-cuenta/proposal.md) | Selector «Tooltip» por cuenta (auto/5h/semanal/ambos) | **Archivado** (2026-12-06); specs `ajustes-cuentas` y `panel-uso`; texto del tooltip comprobado a mano (3.2) |
| [2026-11-16-docs-carga-selectiva](changes/archive/2026-11-16-docs-carga-selectiva/proposal.md) | La documentación, con índice y carga selectiva; `STATUS.md` partido | Archivado; spec `documentacion` |

## Qué NO es este directorio

- No es el README de la app (eso es [`README.md`](../README.md)).
- No es un diario: el diario es [`STATUS.md`](../STATUS.md).
- No es documentación de uso: eso es [`docs/`](../docs/README.md).

La regla de oro sigue siendo la de `AGENTS.md`: **un dato, un sitio**.
