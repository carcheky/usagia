# La app instalada: el paquete y cómo conducirla

> **Para quién:** quien toca el empaquetado (`build.files`, asar, fusibles) o necesita comprobar la app **instalada** moviendo ratón y teclado desde un guion.
> **Responde a:** por qué una app que va bien en desarrollo puede fallar empaquetada, cómo conducir la instalada y qué guiones sueltos existen.
> **Verificado:** medido el 2026-11-15 (paquete) y el 2026-12-07 (integridad del asar y guion contra la 0036 instalada); movido desde `FINDINGS.md` el 2026-12-12 sin cambios de fondo.
> **No cubre:** el pipeline de releases ([releases.md](releases.md)) ni la semántica de las cuotas ([FINDINGS.md](../FINDINGS.md)).

## El paquete (asar): el fallo que no se veía en desarrollo

**Medido el 2026-11-15 en la v1.0.0-beta.2 publicada.** La app instalada
**no mostraba la tarjeta** al pasar el ratón, y el exe seemed funcionar
(arrancaba, tenía icono, la ventana de configuración abría). En desarrollo
todo iba bien, porque `npm start` no empaqueta nada.

Causa: `build.files` solo incluía `src/**` y `assets/**`. **La carpeta
`scripts/` no viajaba en el paquete**, así que en la app instalada faltaban
los tres scripts de PowerShell que la app ejecuta en tiempo de ejecución:

| Script | Para qué | Sin él |
|---|---|---|
| `find-tray-icon.ps1` | localizar el icono de la bandeja | **la tarjeta nunca sale** (no hay ancla) |
| `cred-read.ps1` | leer el Administrador de credenciales | Antigravity ponía *"sin credencial"* |
| `get-claude-usage.ps1` | cuota real de Claude | Claude solo enseñaba las transcripciones locales |

Arreglo (tres cosas, las tres hacen falta):

1. `build.files` incluye `scripts/**/*`.
2. `build.asarUnpack` incluye `scripts/**/*`: dentro de `app.asar` (que es un
   *archivo* con sistema de ficheros virtual) PowerShell no puede ejecutar un
   `.ps1`.
3. `src/main/local/script-path.js` traduce la ruta `app.asar\...` a
   `app.asar.unpacked\...` antes de pasársela a PowerShell. **Cuidado al
   trocear la cadena**: el separador va después de `app.asar`, si no sale
   `app.asar.unpackedscripts\...` y la comprobación de existencia falla en
   silencio.

Lo blinda `scripts/test-package.js`, que ejecuta el job `verify` del pipeline.

**Trucos de pruebas que casi costan un diagnóstico falso:**

- `ELECTRON_RUN_AS_NODE=1` estaba en el entorno del shell: Electron se
  ejecutaba como Node y **no abría ninguna ventana**. El síntoma (proceso
  vivo, sin ventanas) es el de "la app no pinta nada". Se ve enseguida en la
  salida: `bad option: --preview` (lo dice Node, no Electron).
- Las coordenadas del ratón de Windows son **lógicas**, y UI Automation
  devuelve **físicas**. Con escalado 200 % hay que dividir entre 2, o el
  puntero se va a la esquina de la pantalla.
- Los scripts de PowerShell necesitan **PowerShell 7** (`pwsh`), no el 5.1.

**La integridad del asar (medido el 2026-12-07 con la 0036 instalada).** El fusible
`EnableEmbeddedAsarIntegrityValidation` está activo en el binario publicado
(`scripts/check-fuses.js` lo comprueba) y el `app.asar` lleva su manifiesto de
integridad en la cabecera (el JSON con los `sha256` de cada fichero). Dos detalles
que no se ven y que hay que saber:

- **La firma cubre la CABECERA del asar, no todo el fichero.** `app-builder-lib`
  hashea solo la cabecera (`asar/integrity.js` → `hashHeader`). Cambiar un byte del
  *contenido* (los assets) **no** rompe nada; cambiar la cabecera **sí**:
  Electron aborta con `FATAL: Integrity check failed for asar archive entry '<header>'`.
  Para probarlo de verdad hay que tocar la cabecera, no un asset.
- El hash va incrustado en el `.exe`, **no** en el `app.asar`: es el SHA-256 de la
  cabecera, así que no aparece al hashear el asar entero (el `sha256` del fichero
  completo no está en ninguna parte del ejecutable).

## Conducir la app instalada desde un guion (2026-12-07)

Para comprobar la app **instalada** en marcha hace falta mover el ratón y el teclado de
verdad. Lo que funcionó, con la app en `%LOCALAPPDATA%\Programs\Usagia`:

- **Ratón y teclado:** `SetCursorPos` + `mouse_event` (y `keybd_event` para escribir).
  La sesión tiene que ser la interactiva (aquí la 1): en la 0 no hay escritorio.
- **Capturas:** `.NET Graphics.CopyFromScreen` de la pantalla virtual. Lo que se ve en
  la banda de iconos o en el panel se lee de la captura; el **texto flotante** no (lo
  dibuja el shell por encima), pero **UI Automation** lo devuelve como nombre
  accesible del botón de la bandeja.
- **Ventanas de la app:** `EnumWindows` filtrando por PID; hay que distinguir la
  ventana del panel (`titulo == 'Usagia'`) de la de Configuración y de las de Chromium
  (`Chrome_WidgetWin_0`), que también cuelgan del mismo proceso.

**Tres trampas que hacen perder tiempo:**

- **El icono de la bandeja se mueve** cuando otro icono desaparece (cerrar una app):
  hay que releer `scripts\find-tray-icon.ps1` antes de cada clic.
- **Con el panel abierto, el nombre del icono de la bandeja sale VACÍO.** Es por
  diseño (`main.js`: el tooltip nativo se vacía para no tapar los botones del panel),
  así que entonces el icono se reconoce por su posición, no por su nombre.
- **El detector de «panel tapado» (`scripts\panel-covered.ps1`) necesita la ventana por
  delante en el z-order**, no solo encima: una ventana *siempre encima* tapa al panel
  aunque la app lo suba.

**El watchdog deja rastro en `crash.log`** y `watchdog.running` **se queda a propósito**
tras una muerte brusca (es lo que le dice al guardián que no hubo cierre ordenado).
Al arrancar a mano, la cuenta se reinicia y queda la línea «la sesion anterior termino
sin cerrarse (y no se relanzo)».

**`scripts/release.js` llama a la API de GitHub y solo se autentica si tiene
`GITHUB_TOKEN`** (`release.js`: `const TOKEN = process.env.GITHUB_TOKEN || ...`). Sin la
variable, la llamada sale **sin autenticar** y desde una IP compartida se come el cupo:
falla con `403 API rate limit exceeded` y el `--dry-run` no enseña el changelog. Con el
token del gestor de credenciales en `$env:GITHUB_TOKEN` va bien. El pipeline no lo
sufriría (ya trae `GITHUB_TOKEN`), pero el checklist de la fusión, sí.

## Guiones sueltos que ya funcionan

```bash
node scripts/antigravity-quota.mjs                       # cuota de Antigravity (JSON + resumen)
pwsh -File scripts/Get-AntigravityQuota.ps1               # lo mismo en PowerShell
pwsh -File scripts/get-claude-usage.ps1 -Json             # cuota de Claude
pwsh -File scripts/get-deepseek-balance.ps1 -Json         # saldo y gasto de DeepSeek
node scripts/check-antigravity-inference.js               # comprueba que Antigravity NO genera (429/403)
npm run probe                                             # los cuatro proveedores desde la app
node scripts/test-accounts.js                             # pruebas del modelo de cuentas
node scripts/test-package.js                              # pruebas del paquete (scripts desempaquetados)
npm run preview:settings                                  # captura de la ventana de configuración
```
