Arriba: ../../AGENTS.md

# src/renderer/ (tarjeta y configuración)

HTML/CSS/JS de las dos ventanas. Puentes con el proceso principal en `src/preload/` (`preload.js`, `settings-preload.js`).

## Mapa

- `card.html`, `card.css`, `card.js`: la tarjeta (panel junto a la bandeja).
- `rate.js`: ritmo %/h y cuenta atrás, funciones puras (se carga como script y se expone en `window.UsagiaRate`; en Node se importa con `require`).
- `settings.html`, `settings.css`, `settings.js`: ventana de configuración (cuentas, orden con ▲ ▼ vía `moveItem`, ajustes).

## Reglas

- Aislamiento: ventanas con `sandbox`, `contextIsolation` y sin `nodeIntegration`; el renderer solo habla por los puentes del preload.
- CSP en `card.html` y `settings.html` (`script-src 'self'`): sin scripts en línea. Hoy no se usa `innerHTML` en el renderer: construye el DOM con nodos y `textContent`.
- La tarjeta pinta `providers` en el orden recibido; `pct` es lo **consumido** (llena la barra).
- Las ventanas no navegan ni abren ventanas nuevas (`ipc-guard.js` en el proceso principal).

## Verlo ejecutándolo

```bash
npm run preview            # tarjeta, con datos reales, y guarda captura
npm run preview:settings   # ventana de configuración
```

`npm run preview` muere con `0x80000003` en una sesión de DSH: no hay GPU utilizable para Chromium. Lánzalo con las banderas:

```powershell
$env:ELECTRON_RUN_AS_NODE=$null
node_modules\.bin\electron.cmd . --preview --disable-gpu --disable-gpu-sandbox --no-sandbox
```

(Verificado el 2026-11-16: la tarjeta se pinta y se guarda la captura.)

## Pruebas

- `test-renderer.js` carga `src/renderer/card.js` con un DOM mínimo: barra sin porcentaje, barra llena con lo consumido (saldo al revés), reinicio junto a su barra, punto con el tono, `+N más`, `max-height`, pie.
- `test-card-window.js` fija el aislamiento de las ventanas (en el lado de `src/main/card.js`).
- **No cubren**: el aspecto real, la animación, el CSS ni `settings.js`. Eso se mira con `npm run preview` y `npm run preview:settings`.
- Tabla completa de suites en [scripts/AGENTS.md](../../scripts/AGENTS.md).
