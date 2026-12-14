# Usagia

**Usagia te dice, de un vistazo, cuánto te queda de tus IAs.** Es una pequeña
app para el escritorio pensada para quien usa a diario Claude, Minimax,
DeepSeek o Antigravity y no quiere llevarse la sorpresa de quedarse sin cuota a
mitad de trabajo.

![El panel de Usagia](preview-card.png)

- Vive en la bandeja del sistema, junto al reloj, sin estorbar.
- Pasa el ratón por su icono y verás un resumen; haz clic y se abre el panel
  con el detalle de cada cuenta.
- Las barras se llenan con lo que ya has gastado y el color avisa cuando queda
  poco.
- Se actualiza sola cada pocos minutos, y también la app se actualiza sola.

Funciona en **Windows** y **Linux**.

## Instalación

1. Entra en la página de [Releases](https://github.com/carcheky/usagia/releases).
2. Descarga el instalador de tu sistema:
   - **Windows**: el que se llama `Usagia-Setup-…-win-x64.exe`. Hay también una
     versión *portable* que no se instala, pero esa no se actualiza sola.
   - **Linux**: sin binario publicado (decisión del 2026-12-06); el soporte sigue en
     el código y se puede compilar desde las fuentes.
3. Ábrelo. La primera vez la app aparece directamente en la bandeja.

**¿Estable o beta?** Las versiones marcadas como *Pre-release* son betas: traen
lo último antes que nadie, pero pueden tener algún fallo. Si prefieres
tranquilidad, quédate con la versión estable más reciente.

**Primer arranque en Windows 11.** Windows suele esconder los iconos nuevos
dentro de la flechita de «iconos ocultos». Arrastra el icono de Usagia desde
ahí hasta la barra, junto al reloj: así lo verás siempre y el panel se abrirá
justo encima.

## Uso diario

| Si haces esto… | …pasa esto |
|---|---|
| Pasas el ratón por el icono | Sale un resumen corto de cada IA. No abre nada |
| Haces clic en el icono | Se abre el panel. Otro clic lo cierra. Si está tapado por otra ventana (con la chincheta, por otra que también vaya siempre encima), un clic en el icono lo trae al frente; con otro clic se cierra. Ese clic tarda medio segundo en responder: mira si algo lo tapa |
| Apartas el ratón | Sin chincheta, el panel se oculta solo a los 10 segundos. Si vuelves antes, se queda |
| Pulsas la chincheta 📌 | El panel se queda siempre encima de las demás ventanas y ya no se oculta solo. Solo lo cierra un clic en el icono |
| Arrastras el panel | Se queda donde lo dejes, también la próxima vez que lo abras o reinicies |
| Pulsas ↻ | Pide los datos ya, sin esperar |
| Haces doble clic en ↻ | Activa el **refresco rápido**: los datos se actualizan cada 30 segundos y el botón queda marcado. Otro doble clic lo apaga |
| Pulsas el nombre de una IA | Abre su página de uso en el navegador |
| Pulsas ⚙ | Abre la configuración |
| Haces clic derecho en el icono | Menú con el resumen, *Refrescar ahora*, *Buscar actualizaciones*, *Colocar junto al icono* (devuelve el panel a su sitio), *Copiar informe de errores*, configuración y salir |

Cuando llegan datos nuevos, las barras y los números se mueven desde el valor
anterior para que veas qué ha cambiado. Al lado de cada porcentaje que sube
aparece a qué ritmo lo estás gastando.

Sin la chincheta, el panel es una ventana normal: al abrirlo coge el foco, y
en cuanto haces clic en cualquier otra ventana (también en la que estabas
usando) esa pasa por delante y lo tapa.

## Cuentas y proveedores

En muchos casos **no tienes que configurar nada**: si ya usas una de estas
herramientas en tu equipo, Usagia encuentra sola tu sesión.

| IA | Cómo se conecta |
|---|---|
| **Claude** | Usa la sesión de Claude Code o de Claude Desktop de tu equipo. Una clave de la API de Anthropic **no sirve** para ver la cuota |
| **Antigravity** | Usa la sesión que dejó Antigravity al entrar con tu cuenta de Google. No hace falta tenerlo abierto |
| **Minimax** | Necesita la clave de tu plan (empieza por `sk-cp-`) |
| **DeepSeek** | Necesita una clave de la API (empieza por `sk-`) |

Para añadir o cambiar una cuenta, abre la configuración (⚙):

- **+ Añadir cuenta** y elegir de qué IA es. Puedes tener **varias cuentas
  de la misma IA**, por ejemplo la del trabajo y la personal; cada una sale en
  su fila.
- **Obtener token** te lleva a la web donde se crea la clave (Minimax y
  DeepSeek). En Claude y Antigravity, **Página del proveedor** abre su página
  de cuenta.
- **Probar** comprueba que la clave funciona antes de guardar.
- **▲ ▼** mueven la cuenta arriba o abajo. **El orden de la lista es el del
  panel, el del tooltip del icono y el del menú**: la primera cuenta sale la
  primera en todos. El orden se aplica al pulsar **Guardar** (con **Cancelar**
  se descarta); una cuenta nueva se añade al final y una desactivada conserva su
  sitio en la lista, aunque no salga en el panel.
- Si dejas la clave vacía, Usagia la busca sola en tu equipo.

Si una IA no tiene clave, aparece en el panel como *sin credencial*, con una
pista de qué hacer.

### Privacidad

- Todo se queda en tu equipo. Usagia no tiene servidores propios: solo habla
  con cada proveedor para preguntar tu consumo y con GitHub para ver si hay
  versión nueva.
- La configuración se guarda en tu carpeta de usuario (en Windows,
  `%APPDATA%\Usagia`).
- Las claves que pegues se guardan **cifradas** con el almacén seguro de tu
  sistema; nunca en texto plano.
- Usagia lee las sesiones de otras herramientas, pero no escribe en ellas. Si
  la de Claude Code ha caducado, le pide a Claude Code que la renueve.
- El **historial de consumo** (ver [Historial](#historial-local-de-consumo)) se
  queda en un fichero de tu carpeta de datos: no se envía a ningún sitio, se
  puede desactivar y se puede borrar entero desde la configuración.

## Ajustes

En la ventana de configuración (⚙):

| Ajuste | Qué hace |
|---|---|
| Cuentas (▲ ▼) | El orden de la lista es el del panel, el tooltip y el menú (ver [Cuentas y proveedores](#cuentas-y-proveedores)) |
| Tooltip (por cuenta) | Qué ventana enseña el tooltip del icono para esa cuenta: Automático (la más gastada, como siempre), 5 h, Semanal o Ambos. Solo sale en las IAs con ventanas de 5 h y semanal (Claude, Minimax y Antigravity). Si la ventana elegida no llega en la respuesta, sale como «— 5 h» junto a lo que haya. Solo cambia el tooltip: el panel enseña todo |
| Actualizar cada (segundos) | Cada cuánto se piden los datos en segundo plano (2 minutos de serie) |
| Refresco rápido cada (segundos) | El intervalo del refresco rápido que activas con doble clic en ↻ (30 s de serie, mínimo 15) |
| Modo debug | Guarda un registro detallado para diagnosticar problemas (`debug.log`, hasta 1 MiB más la copia anterior en `debug.log.1`) y comprueba actualizaciones al abrir el panel |
| Buscar actualizaciones automáticamente | Mira si hay versión nueva al arrancar y cada 6 horas |
| Bajarla en cuanto haya una | Descarga la versión nueva sin preguntar |
| Instalarla sola al cerrar la app | Instala lo descargado cuando cierras Usagia |
| Canal de actualización | Automático (el mismo tipo que tu versión), solo estables o solo betas |
| Avisos de cuota | Notificación cuando una cuota está a punto de agotarse y cuando se repone (ver [Avisos](#avisos-de-cuota)). Un segundo interruptor añade el aviso «en amarillo» |
| Iniciar con Windows | Arranca Usagia al iniciar sesión, en la bandeja y sin abrir el panel. Desactivado de serie |
| Historial | Guardar el consumo en tu equipo, cuántos días conservarlo y el botón *Borrar historial* (ver [Historial](#historial-local-de-consumo)) |

Si dejas un campo vacío, se queda el valor que tenía.

### Avisos de cuota

Usagia puede avisarte con una notificación de Windows cuando una cuenta entra en
rojo (le queda menos del 20 %) y cuando **se repone**. Está activado de serie; la
casilla de *Avisos de cuota* también permite avisar en amarillo (menos de la mitad).

- Solo en la app **instalada en Windows**: con el portable, desde las fuentes o en
  Linux no sale ninguna notificación.
- No avisa al arrancar con la cuota ya baja, ni por una lectura aislada rara, ni
  por un fallo de red. El mismo aviso de la misma cuenta no se repite antes de
  30 minutos.

### Historial local de consumo

Usagia apunta cuánto llevas gastado de cada cuenta para poder verlo después.
**Todo se queda en tu equipo** (`history.jsonl` en la carpeta de datos): no se
envía a ningún sitio. Solo guarda lecturas correctas, una por cada cambio o cada
10 minutos, y borra lo que pasa de los días elegidos (60 de serie) o de 5 MB.

Se desactiva con la casilla *Guardar el historial…* y *Borrar historial* lo vacía
(pide confirmación). Por ahora no hay gráfica en el panel: el historial se
acumula para lo que venga después.

### Informe de errores

*Copiar informe de errores* (menú del clic derecho) deja en el portapapeles la
versión y las últimas líneas de los registros, para pegarlo en una incidencia.
Las claves y credenciales salen tachadas y los correos, enmascarados; aun así,
**léelo antes de pegarlo**.

### Accesibilidad

La tarjeta se puede leer con un lector de pantalla (cada barra anuncia su cuenta y
su porcentaje, y el pie anuncia los cambios) y recorrer con el teclado: Tab pasa
por ⚙, ↻ y 📌, con un contorno visible en el que está activo.

## Actualizaciones

Con el instalador de Windows (o el AppImage de Linux, hoy sin binario publicado:
decisión del 2026-12-06), **Usagia se actualiza sola**: baja la versión nueva en segundo plano y la instala al cerrarla. Si no
quieres esperar, el aviso del panel tiene un botón para instalarla ya.

- **Betas solo avisan de betas; estables solo de estables.** En *Automático*,
  Usagia mira qué tienes instalado: con una beta te avisa de betas nuevas, y con
  una estable, de estables nuevas. Una beta nunca salta sola a la estable.
- **Cambiar de canal instala la última versión de ese canal.** Al guardar un
  canal distinto (*Estable* o *Beta*), Usagia busca la última versión publicada
  de ese canal, la descarga y te pregunta antes de instalarla («Instalar ahora»;
  si cierras la app, se instala según *Instalarla sola al cerrar la app*). Así
  se sale de las betas (o se entra en ellas) sin esperar a que salga otra.
  **Solo si esa versión está firmada:** si la última del canal no lleva el
  manifiesto firmado de Usagia (por ejemplo, la estable 1.0.0, anterior a la
  firma), no se ofrece ni se descarga nada, y la ventana dice por qué.
- **Puede ser una bajada de versión.** Si la última del canal es más antigua que
  la que tienes (por ejemplo, de la beta 1.2.0-beta.0003 a la estable 1.1.0),
  se ofrece igual y la ventana lo dice: *«Bajar a 1.1.0 (la última del canal
  Estable)»*. Una versión antigua puede no entender los ajustes nuevos: tu
  configuración se conserva, pero lo nuevo se ignora.
- Volver a *Automático* no instala nada: sigue la regla de arriba. Si el canal
  elegido ya es el tuyo, o la última ya es la que tienes, te lo dice («Ya tienes
  la última del canal Estable»).
- Puedes buscar a mano cuando quieras: *Buscar actualizaciones* en el menú del
  icono o *Buscar ahora* en la configuración.
- La versión portable y el `.deb` no se actualizan solos: el aviso te lleva a
  la página de descarga.

## Problemas frecuentes

**No veo el icono.** Mira en la flechita de «iconos ocultos» de la barra de
tareas y arrástralo junto al reloj.

**El panel sale en una esquina, no junto al icono.** Suele pasar cuando el
icono está en «iconos ocultos». Sácalo a la barra. Si lo moviste tú a otro
sitio, usa *Colocar junto al icono* en el menú del clic derecho.

**Usagia se cerró sola y volvió a abrirse.** Es el watchdog: si la app falla, se
relanza sola (como mucho 3 veces en 15 minutos, para no entrar en bucle). Si se
cae solo el panel o la configuración, se recarga esa ventana. El motivo queda en
`%APPDATA%\Usagia\crash.log`. Cerrarla con *Salir* no la relanza. Si el panel no
se recupera, el tooltip del icono lo avisa y el menú ofrece *Reiniciar Usagia*.

**Al volver de suspender el equipo** (o desbloquearlo), Usagia refresca sola a los
5 segundos, para no enseñarte datos viejos.

**El panel se cierra solo.** Es normal sin la chincheta: se oculta a los 10
segundos sin el ratón encima. Pulsa 📌 para dejarlo fijo.

**Una IA sale como «sin credencial».** Abre ⚙, pega su clave en esa cuenta y
pulsa *Probar*.

**Claude no muestra la cuota o dice que el token ha caducado.** Abre Claude
Code o Claude Desktop un momento para que renueven la sesión; si tienes Claude
Code instalado, Usagia intenta renovarla sola. Si Claude responde que hay
demasiadas consultas, Usagia espera unos minutos antes de volver a preguntar.
En Windows, para leer la sesión de Claude Desktop hace falta PowerShell 7.

**Una actualización no se instala.** El aviso del panel dice por qué y te deja
un botón *Descargar* para instalarla a mano. El registro está en
`%APPDATA%\Usagia\updater\update.log`.

**Algo raro que no sale aquí.** Activa el *Modo debug*, repite lo que falló y
envía el archivo `debug.log` de la carpeta de Usagia al abrir una incidencia.

## Para desarrolladores

- [Desarrollo](docs/desarrollo.md): arrancar desde el código, de dónde saca
  cada proveedor su credencial, la configuración guardada, cómo añadir un
  proveedor y la estructura del código.
- [Releases y actualizaciones](docs/releases.md): cómo se publican las
  versiones y cómo funciona el actualizador.
- [Hallazgos de cada proveedor](FINDINGS.md), [reglas de trabajo](AGENTS.md) e
  [índice de la documentación](docs/README.md).
