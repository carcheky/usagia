# Usagia — reglas para quien trabaje en este repo

App de bandeja (Electron) con la cuota de varias cuentas de IA. **Conventional commits + releases automáticas**.

## Comandos

- `npm test` (todas las suites, Node puro, ~1 s) · `npm run lint` (antes de las pruebas en el pipeline).
- `npm run preview` / `npm run preview:settings` (ver «Ojo» abajo) · `npm run test:ci-env` (hace red; fuera de `npm test`).

## Ramas

| Rama | Papel |
|---|---|
| `beta` | **Rama de trabajo.** Todo commit del bucle va aquí. |
| `main` | **Rama de publicación.** Solo recibe `beta` por fast-forward. |

```bash
git switch beta      # el bucle trabaja aquí (main la fusiona solo el usuario: `git merge --ff-only beta`)
```

> **Regla dura: nunca se empuja un commit del bucle directamente a `main`.**
> `main` es la rama cuya protección bloquea el force-push, y publicar estable
> sin pasar por `beta` es lo que rompe el job `commits` (que mira el rango
> del push).

> **Regla más dura todavía: `main` solo la fusiona el usuario.** Publicar una
> versión estable es su decisión, no la de ninguna sesión ni la de ningún
> agente. Una sesión trabaja en `beta`, hace `git push origin beta` (eso sí
> genera pre-releases, que es lo normal) y **no toca `main`**: ni la fusiona,
> ni la crea, ni la empuja, ni cambia la rama por defecto del repo. Si cree
> que toca publicar una estable, no la publica.
>
> **Y no se lo recuerdes.** No lo menciones en los resúmenes, ni al cerrar una
> tarea, ni en cada paso: publicar estable no es asunto de la sesión, y
> repetirlo solo es ruido.

> Antes de cada `git push`, `git status --porcelain` tiene que salir vacío.
>
> Antes de `git push`, `npm test` y el lint tienen que pasar sobre el árbol **ya integrado**
> (un push con una suite en rojo hizo fallar `verify`).

## Releases

La versión **la decide el mensaje de commit**, no nadie a mano:
`fix:` → patch · `feat:` → minor · `BREAKING CHANGE:` → major ·
`docs:`/`chore:`/`ci:`/`refactor:` no publican nada.

Pipeline (`.github/workflows/release.yml`): `commits` → `verify` (lint + humo + tests)
→ `release` (`scripts/release.js`) → `build-windows` + `build-linux`. `build-linux`
está con `if: false`: **sin binario Linux publicado** (decisión del 2026-12-06, el
soporte de código sigue). Detalle en [docs/releases.md](docs/releases.md).

`git push origin beta` -> Release `v1.0.0-beta.NNNN` (pre-release).

> ⚠️ **Nunca crees tags a mano** ni edites el número de versión:
> `scripts/release.js` los pone, y un tag manual lo duplica.
> La versión de `package.json` queda en `0.0.0`: la pone el script y el
> pipeline se la pasa a electron-builder con `--config.extraMetadata.version=`.
>
> **El changelog es de la app, no del repo.** Un cambio del pipeline, de la
> documentación o de las pruebas va como `ci:`, `docs:` o `test:`: no publica
> release ni aparece en ninguna. Solo `feat:`, `fix:` y `perf:` son de la app.

## Reglas de la app

- **Cada proveedor se resuelve por cuenta, no por id.** Una "cuenta" es un
  proveedor + un nombre + su credencial + su interruptor, y puede haber
  **varias del mismo proveedor**. El id de la cuenta es la clave de los
  resultados y de las cachés: si añades un proveedor que cachea (Claude,
  Antigravity), **cachea por `ctx.instance.id`** (Claude) o por algo único de
  cada cuenta (Antigravity cachea el `access_token` por `refresh_token`,
  `antigravity.js:89`), o la respuesta de una cuenta se le servirá a otra.
- **La cuota de Claude solo se consulta con un token OAuth** (`sk-ant-oat…`).
  Una clave API (`sk-ant-api…`) no vale: la app la descarta y lo avisa en la
  nota de la tarjeta, para que no tapee la sesión local.
- **La app no necesita credenciales propias.** Se resuelven en cascada:
  credencial de la cuenta → variable de entorno → harness DSH
  (`~/.dsh/.credentials.yaml`) → almacenes nativos (Administrador de
  credenciales de Windows, caché cifrada de Claude Desktop). Si añades un
  proveedor, sigue esa cadena.
- **Los porcentajes se normalizan a "usado"**, que es como los muestran todos
  los paneles. La escala es fija por proveedor (`pct100()`), nunca se adivina.
- **La semántica de cada endpoint está en `FINDINGS.md`**, que es la fuente
  única de verdad. Actualízalo cuando descubras algo: lo que hay ahí lo usan
  otras sesiones.
- **La app no debe morir en silencio**: hay dos watchdogs (`scripts/run.js` en
  desarrollo, `src/main/watchdog.js` en la app instalada; recargan el renderer
  caído y relanzan como mucho 3 veces en 15 min, todo en `crash.log`). Detalle y
  motivo: [docs/desarrollo.md](docs/desarrollo.md#notas-y-límites) y AUD-07 de [docs/auditoria-2026-12-07.md](docs/auditoria-2026-12-07.md).
- **Scripts de PowerShell (también los de pruebas): `$ErrorActionPreference='Stop'`**, y
  nunca se borra a partir de una variable sin comprobar antes que no está vacía y que
  apunta dentro de la carpeta temporal propia. (El 2026-12-07 un
  `Get-ChildItem $VAR -File | Remove-Item` con `$VAR` vacía borró 12 ficheros de la
  raíz del repo, y Nextcloud propagó el borrado.)
- Lo que se toca en la UI se comprueba **ejecutando la app**, no narrando.
- **Ojo: `npm run preview` muere con `0x80000003` en una sesión de DSH.** No es
  un fallo del repo: **no hay GPU utilizable** para Chromium, y el respaldo sin
  GPU de `scripts/run.js` solo se aplica a la app de larga vida. Para verlo,
  lánzalo con las banderas:

  ```powershell
  $env:ELECTRON_RUN_AS_NODE=$null
  node_modules\.bin\electron.cmd . --preview --disable-gpu --disable-gpu-sandbox --no-sandbox
  ```

## Pruebas

> **Regla dura: un `fix:` o un `feat:` sin su prueba no se commitea.**
> Antes de arreglar algo, escribe la prueba que lo reproduce (en rojo) y
> luego arréglalo (en verde). Así el siguiente que toque ese código no tiene
> que volver a entender el bug: la suite se lo dice. Un cambio que rompe una
> prueba existente **no se arregla cambiando la prueba** salvo que el
> comportamiento esperado haya cambiado a propósito, y entonces se dice en
> el commit.

`npm test` es lo que ejecuta el job `verify`: **nada se publica si una suite falla**.
Tabla de suites y cómo añadir una: [scripts/AGENTS.md](scripts/AGENTS.md).
No cubre colocación de ventana, sondeo del icono por UI Automation, `.ps1` ni el
arranque real de Electron: si los tocas, `npm run preview` y una pasada a mano.

## Documentación: la regla de oro

Lo que se aprende trabajando **no se queda en la conversación**: se documenta en
`docs/`. El índice es [docs/README.md](docs/README.md) y el método (qué se carga
en cada tarea, dónde va cada cosa) está en [docs/METODOLOGIA.md](docs/METODOLOGIA.md).

- **Un dato, un sitio**: endpoint o cuota medida → `FINDINGS.md`; estado del
  proyecto → `STATUS.md`; historial cerrado → [docs/historial.md](docs/historial.md);
  regla de trabajo → este fichero; uso de la app → `README.md`; decisión durable →
  `docs/decisions/`; método → `docs/`. No se copia lo que ya dice otro documento: se enlaza.
- **Carga selectiva**: antes de abrir nada, la receta de la tarea
  ([§4](docs/METODOLOGIA.md#4-recetas-qué-cargar-según-la-tarea)). `STATUS.md`,
  `FINDINGS.md` y `docs/historial.md` se leen **por secciones** (tabla de secciones al
  principio; se regenera con `node scripts/docs-metrics.js --fix <fichero>`). Nunca enteros.
- **Cada documento dice para quién es, a qué responde y cuándo se verificó**
  (`Para quién` / `Responde a` / `Verificado`), con un propósito y como mucho 300
  líneas (el historial está exento).
- El commit va como `docs:`; `scripts/test-docs.js` lo comprueba. La skill `usagia-docs` dice qué leer y dónde escribir.

## Varias sesiones en el mismo repo

Puede haber varias sesiones a la vez; el canal es el repo. Lee `STATUS.md` al empezar,
reserva el fichero en *Sesiones activas* antes de editarlo, no commitees trabajo ajeno.
Traspaso, cuota, subagentes baratos y modelos: [docs/sesiones-y-modelos.md](docs/sesiones-y-modelos.md).

## Mapa

- Índice y método de documentación: [docs/README.md](docs/README.md) · Pipeline y canales: [docs/releases.md](docs/releases.md)
- Sesiones, traspasos y modelos: [docs/sesiones-y-modelos.md](docs/sesiones-y-modelos.md)
- Reglas por carpeta (la tabla de suites está en `scripts/AGENTS.md`): [src/main/AGENTS.md](src/main/AGENTS.md) · [scripts/AGENTS.md](scripts/AGENTS.md) · [src/renderer/AGENTS.md](src/renderer/AGENTS.md)
