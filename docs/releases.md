# Releases y actualizaciones

> **Para quién:** quien toca el pipeline, publica versiones o depura una actualización que no se instala.
> **Responde a:** cómo se numeran y publican las versiones, qué binario se actualiza solo y cómo, y qué hace la app cuando la instalación falla.
> **Verificado:** 2026-12-07 · integridad de la actualización (manifiesto firmado y clave fijada, AUD-02) probada en `test-updates.js`, `test-main.js` y `test-release.js`.
> **No cubre:** las reglas de ramas y commits (están en [AGENTS.md](../AGENTS.md)) ni el uso de la app (en el [README](../README.md)).

## Cómo se publica una versión

Las versiones las publica **GitHub Actions**, no una persona. La versión la
decide el mensaje del commit (conventional commits) y **nunca se escribe a
mano**.

| Rama | Qué publica |
|---|---|
| `beta` | Pre-releases: `v1.1.0-beta.1`, `v1.1.0-beta.2`… |
| `main` | Versiones estables: `v1.1.0` |

`beta` es la rama de trabajo; `main` es la de publicación y solo recibe
`beta` por *fast-forward*.

```bash
git push origin beta                                          # -> v1.1.0-beta.N
git switch main && git merge --ff-only beta && git push origin main   # -> v1.1.0
```

El pipeline (`.github/workflows/release.yml`) encadena:

```
commits (commitlint) -> verify (humo de la app) -> release (scripts/release.js)
                                                         |
                                    +--------------------+--------------------+
                                    |                                         |
                             build-windows                          build-linux
                        NSIS + portable .exe                  AppImage + deb
```

Cada build compila **desde el tag** que nombra la release, no desde el HEAD de
la rama, y adjunta sus binarios a esa misma release. La versión va incrustada
en el binario (`--config.extraMetadata.version=`); en `package.json` queda
`0.0.0` porque la pone `scripts/release.js`: en `beta` sale `v1.0.0-beta.NNNN`
(siempre cuatro dígitos) y en `main` la estable `v1.0.0`. El changelog solo
lleva cambios de la app (`feat`, `fix`, `perf`); `ci:`, `chore:` o `docs:` ni
aparecen ni publican nada.

Nombres de los binarios (`package.json` → `build`): `Usagia-Setup-<v>-win-x64.exe`
(instalador NSIS), `Usagia-portable-<v>-win-x64.exe`, `Usagia-<v>-linux-x86_64.AppImage`
y el `.deb`.

## Cómo se actualiza la app

La app mira las releases publicadas en GitHub y **se actualiza sola** cuando el
binario instalado lo permite (el instalador NSIS de Windows y el AppImage de
Linux): descarga la versión nueva en segundo plano, la instala en silencio al
cerrar la app y, si se pulsa el aviso, la instala y vuelve a abrir ya
actualizada.

- **Tarjeta**: franja con el estado, que cambia sola: `v1.1.0-beta.0002 →
  v1.1.0-beta.0003 disponible`, `Descargando v1.1.0-beta.0003… 42 %`,
  `v1.1.0-beta.0003 lista para instalar` (botón *Reiniciar e instalar*) o el
  motivo del fallo (con el enlace a la release como salida).
- **Menú del icono**: *Buscar actualizaciones* (a mano: funciona aunque la
  búsqueda automática esté apagada), *Actualizar a …* (empieza la descarga) /
  *Reiniciar e instalar …* (ya descargada) y la versión instalada.
- Apagar *Buscar actualizaciones automáticamente* solo apaga la búsqueda
  automática: no borra el aviso que ya hubiera ni lo ya descargado.
- **Ventana de configuración**: buscar, bajar e instalar al cerrar (los tres
  interruptores), el canal, la versión instalada y si ese binario concreto se
  actualiza solo.
- **Aviso del sistema**: una vez por versión, solo en la app empaquetada.

**Cuándo sí y cuándo no** (la ventana de configuración lo dice con el motivo):

| Binario | ¿Se actualiza solo? |
|---|---|
| Instalador NSIS (Windows) | **Sí**: descarga + instalación silenciosa + relanzado |
| AppImage (Linux) | **Sí**: se reemplaza el AppImage y se relanza |
| Portable | No (se descomprime en una carpeta nueva en cada arranque) |
| `.deb` | No (queda el enlace a la release) |

> **La primera vez** hay que instalar a mano: el binario antiguo no trae el
> actualizador. A partir de ahí, las siguientes se instalan solas.

**Integridad (desde el 2026-12-07, AUD-02), coste cero:**

1. **Manifiesto firmado.** El job de compilación genera `checksums.txt` (SHA-256
   de cada binario y la versión) y `checksums.txt.sig` (firma Ed25519) con
   `scripts/sign-manifest.js`, y los sube con la release. La clave privada es el
   secreto **`UPDATE_SIGNING_KEY`** de GitHub Actions: sin él, el job falla y no
   se publica nada.
2. **Clave fijada en la app.** La pública va en `src/main/update-key.js`. La app
   instalada solo baja e instala si el manifiesto está firmado con esa clave, es
   de la versión que se instala y lista el instalador con el SHA-256 que de
   verdad tiene. Si falla algo, **no se instala** y la tarjeta dice por qué. Quien
   solo controle el repo o el token de GitHub no puede producir un manifiesto
   válido.
3. **Comprobaciones extra:** el `digest` de GitHub tiene que coincidir con el
   manifiesto y, en Windows, una firma Authenticode rota bloquea la instalación.
   Hoy no hay certificado de una CA (`EXPECTED_PUBLISHER = null` en
   `src/main/update-install.js`): SmartScreen avisa en la instalación **manual**.
   Es un riesgo aceptado.

**La clave privada es un secreto que custodia el usuario.** Si se pierde, las
apps instaladas no aceptarán nada firmado con otra: habrá que reinstalar a mano.
Si se filtra, hay que rotarla. **Rotación:** se añade la pública nueva a
`PUBLIC_KEYS`, se publica una versión firmada todavía con la vieja, se cambia el
secreto y, cuando esa versión esté instalada, se quita la vieja de la lista.

## Cuando la instalación falla

El instalador tarda a propósito 3 s en arrancar: la app tiene que haber muerto
antes, o el NSIS sale con código 2 y no instala nada. El registro de cada
intento queda en `%APPDATA%\Usagia\updater\update.log`.

Si el instalador falla, la app **vuelve a abrirse** (cuando la actualización
la pidió el usuario), anota el fallo en ese registro y **no reintenta esa
versión sola** en cada arranque: la tarjeta pasa a avisar con el motivo y un
botón *Descargar* que abre la release. Al llegar una versión distinta, se
vuelve a intentar solo.

## Canales

**El canal** (`updateChannel`) decide qué versiones cuentan:

| Valor | Qué enseña |
|---|---|
| `auto` (defecto) | El tipo lo decide la versión **instalada**: una beta solo ve betas (nunca salta a una estable, aunque su número sea mayor); una estable solo ve estables |
| `stable` | Solo estables. Es la salida de las betas |
| `beta` | Solo betas (ya no incluye estables). Es la entrada a las betas |

La comparación es semver: `1.0.0 < 1.0.1 < 1.1.0 < 2.0.0`, y una beta es menor
que su estable (`1.0.0-beta.0010 < 1.0.0`). Se comprueba al arrancar y cada 6
horas (sin gastar cuota: es la API pública de GitHub). Con el modo debug,
también al abrir el panel (como mucho una vez por minuto). *Buscar ahora* usa el
canal elegido en el desplegable aunque no se haya guardado.

**Betas solo avisan de betas, estables solo de estables.** Quien tiene una beta
y quiere la estable cambia el canal a `stable` en Configuración (se ofrece como
cualquier actualización si es más nueva en semver) o la instala a mano. Antes
existía una regla `sameCode` (la beta no saltaba a la estable de su mismo
commit); con el canal por tipo ya no se alcanza y se eliminó.

**Cambiar de canal instala la última de ese canal** (`updates.checkChannelSwitch`,
`switchUpdateChannel` en `main.js`). Se dispara solo cuando `settings:save` cambia
`updateChannel` **a `stable` o `beta`** (no en cada guardado; `auto` no instala nada):

- Busca la **última release publicada del canal con binario del sistema** (una recién
  creada sin adjuntos no vale; no se baja a una vieja por esperar a la nueva), la
  **descarga y la deja lista** (`ready`), con las marcas `downgrade`/`channel` en el
  estado. **No instala sola**: la ventana pregunta con «Instalar ahora» y, al cerrar, se
  instala según `updateInstallOnQuit`.
- Si es **más antigua** que la instalada es una **bajada** deliberada
  (p. ej. `1.2.0-beta.0003` → `1.1.0`): el texto dice «Bajar a X (la última del canal
  Estable)» y avisa de que una versión antigua puede no entender los ajustes nuevos
  (`config.json` se conserva; lo nuevo se ignora).
- Idempotente: si la última del canal ya es la instalada → «Ya tienes la última»; si ninguna
  release del canal trae binario del sistema → mensaje (`noBinary`), sin error. Un fallo de
  red no impide guardar el canal.
- La oferta de bajada sigue en pie mientras ese canal esté elegido (la búsqueda normal de
  cada 6 h no la borra).
- **La bajada no la bloquea ningún paso**: `updates.js` la ofrece sin comparar «más
  nueva», `installScript` lanza `/S --updated` sin mirar versiones y la plantilla NSIS de
  electron-builder (`app-builder-lib` 26.18.1, `templates/nsis`) no tiene ninguna
  comprobación de versión: desinstala la anterior e instala encima. Comprobado leyendo
  la plantilla y por pruebas; **no** con un instalador real (ver `STATUS.md`).