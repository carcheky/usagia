Arriba: ../../AGENTS.md

# src/main/ (proceso principal)

Electron main: bandeja, ventana del panel, temporizadores, proveedores, credenciales y configuración. Sin DOM. Detalle de uso y esquema de `config.json`: [docs/configuracion.md](../../docs/configuracion.md); uso y proveedores: [docs/desarrollo.md](../../docs/desarrollo.md); panel: [docs/panel.md](../../docs/panel.md).

## Mapa

- `main.js` arranque, bandeja, temporizadores, menú; `panel-logic.js`, `panel-trace.js`, `freshness.js`, `card-state.js` lógica pura del panel.
- `card.js` ventana del panel; `settings.js` ventana de configuración; `ipc-guard.js` solo atiende IPC de páginas `app://bundle/`.
- `hover.js` localiza el icono de la bandeja; `covered.js` detecta el panel tapado; `local/script-path.js` resuelve los `.ps1` desempaquetados.
- `instances.js` cuentas (normalización, catálogo, lista efectiva); `config.js` configuración y migración; `crypto.js` cifrado `enc:v1:`.
- `credentials.js` cascada de credenciales; `local/` credstore de Windows, PowerShell, `claude-cli`, `jsonl-tokens`, `antigravity-client`.
- `providers/` un módulo por proveedor (`claude`, `antigravity`, `deepseek`, `minimax`; `openrouter` y `moonshot` son `optIn`: no se autodetectan) registrados en `providers/index.js`; `http.js` fetch con timeout y `pct100()`.
- `summary.js`, `tooltip.js`, `availability.js` cabecera, tooltip y color del icono.
- `updates.js` decisión de actualizar (pura); `update-check-policy.js`, `update-manifest.js`, `update-key.js` y `update-install.js` (efectos: bajar e instalar).
- `watchdog.js`, `crash-log.js`, `log-file.js` vigilancia y registros.
- `history.js` historial local de consumo (`history.jsonl`, sin Electron; lo llama `refresh()`); `atomic-write.js` escritura `.tmp` + rename, compartida con `config.js`.

## Reglas del módulo

- Los resultados y las cachés se indexan por **cuenta** (`ctx.instance.id`), no por id de proveedor; puede haber varias cuentas del mismo proveedor.
- Si un proveedor cachea, la clave incluye algo único de la cuenta: Claude usa el id de la cuenta, Antigravity cachea el `access_token` por `refresh_token` (`tokenCache` en `providers/antigravity.js`).
- La cuota de Claude solo se consulta con token OAuth (`sk-ant-oat…`); una clave `sk-ant-api…` se descarta y se avisa en la nota.
- Credenciales en cascada: credencial de la cuenta → variable de entorno → harness DSH (`~/.dsh/.credentials.yaml`) → almacenes nativos. Se lee con `credentials.firstValid([...])`.
- Los porcentajes se normalizan a «usado» con `pct100()` (`http.js`), con escala fija por proveedor; nunca se adivina la escala.
- La semántica de cada endpoint es de [FINDINGS.md](../../FINDINGS.md) (fuente única); actualízalo al descubrir algo.
- El orden de `accounts` en `config.json` es el orden de las cuentas; recorre `orderedResults()` y no `state.results`.
- La app no debe morir en silencio. Dos watchdogs: en desarrollo `scripts/run.js`; en la instalada `src/main/watchdog.js` (recarga el renderer caído; relanza si el proceso principal muere, máximo 3 en 15 min, contados en `watchdog.json`; todo en `crash.log`).

## Suites que cubren este código

- `test-parsers.js`: `pct100`, parseadores, `availability`, `tooltip`.
- `test-providers.js`: `fetchUsage` de los seis proveedores con `fetch` simulado.
- `test-credentials.js`: la cascada con ficheros reales en un HOME falso.
- `test-accounts.js`: `instances.js` y `config.js`; `test-crypto.js`: `crypto.js`.
- `test-local.js`: `summary`, `jsonl-tokens`, `script-path`, `hover`, `config`, `settings`, watchdog.
- `test-main.js`: `main.js` entero con Electron falso; `test-card-window.js`: `card.js`.
- `test-history.js`: `history.js` y `config.history`.
- `test-updates.js`: `updates.js`; `test-migracion.js` y `test-migracion-main.js`: migración de `config.json`.
- Tabla completa en [scripts/AGENTS.md](../../scripts/AGENTS.md).

## Añadir un proveedor

Receta y contrato de métrica en [docs/desarrollo.md](../../docs/desarrollo.md#añadir-un-proveedor-nuevo): módulo en `providers/<id>.js` + registro en `providers/index.js` + su prueba en `test-providers.js`.

## Sin cobertura automática

`card.position`, el sondeo del icono por UI Automation y los `.ps1`: se miran con la app en marcha.
