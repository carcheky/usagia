# Releases y actualizaciones

> **Para quién:** quien toca el pipeline, publica versiones o depura una actualización que no se instala.
> **Responde a:** cómo se numeran y publican las versiones, qué binario se actualiza solo y cómo, y qué hace la app cuando la instalación falla.
> **Verificado:** 2026-12-06 · contenido movido del README principal y ampliado con la regla «una beta no salta a su estable».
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
| `auto` (defecto) | Sigue a la versión instalada: una beta avisa de betas nuevas (y de la estable, que va por delante); una estable solo de estables |
| `stable` | Solo versiones estables |
| `beta` | Estables y betas |

La comparación es semver: `1.0.0 < 1.0.1 < 1.1.0 < 2.0.0`, y una beta es menor
que su estable (`1.0.0-beta.0010 < 1.0.0`). Se comprueba al arrancar y cada 6
horas (sin gastar cuota: es la API pública de GitHub). Con el modo debug,
también al abrir el panel (como mucho una vez por minuto). *Buscar ahora* usa el
canal elegido en el desplegable aunque no se haya guardado.

**Una beta no salta a la estable que es su mismo código.** Al publicar `main`
por *fast-forward* de `beta`, la estable es la misma carpeta con otro nombre:
ofrecerla solo reinstalaría lo que ya se tiene. La app lo detecta comparando el
SHA del commit (`target_commitish`, un SHA de 40 hex) de la estable con el de la
**última** beta y no la ofrece en `auto` ni en `beta` (queda en el registro como
`sameCode`). Una beta **anterior** sí se actualiza, a lo más nuevo, que es
equivalente. Quien elige `stable` a mano sí ve la estable aunque sea el mismo
código: ha pedido salir del carril de las betas. Sin SHA fiable (las betas
`v1.0.0-beta.0001..0010` se publicaron con el nombre de la rama), se ofrece como
siempre.
