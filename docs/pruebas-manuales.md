# Pruebas a mano de una beta nueva

> **Para quién:** quien instala una beta de Usagia en Windows y quiere saber qué mirar.
> **Responde a:** qué comprobar, en qué orden, qué debe pasar y qué enviar si algo falla.
> **Verificado:** 2026-12-07 · textos y comportamiento contrastados con el código; la pasada con la app en marcha es justo la que haces tú.
> **No cubre:** cómo se usa la app ([README](../README.md)) ni cómo se programa.

Ve de uno en uno y marca la tabla. Son unos 20 minutos. Los puntos marcados **(en pruebas)**
dependen de un cambio que todavía se está haciendo: se ajustarán cuando termine.

## Resumen para rellenar

Versión probada: `__________` · Fecha: `__________`

| Nº | Comprobación | ¿Bien? (sí / no) | Notas |
|---|---|---|---|
| 1 | Arranca y sale el icono | | |
| 2 | Pasar el ratón: solo el texto flotante | | |
| 3 | Clic abre y clic cierra | | |
| 4 | Responden los botones y la configuración | | |
| 5 | Panel tapado: el clic lo sube | | |
| 6 | Se oculta solo a los 10 s | | |
| 7 | Chincheta: siempre encima | | |
| 8 | Arrastrar y recordar el sitio | | |
| 9 | El sitio sobrevive a reiniciar la app | | |
| 10 | No sale en Alt+Tab | | |
| 11 | Cuenta atrás en la cabecera | | |
| 12 | Doble clic en ↻: refresco rápido | | |
| 13 | Destello antes de la animación | | |
| 14 | Barras a todo el ancho, valores enteros | | |
| 15 | Orden de las cuentas | | |
| 16 | Selector «Tooltip» por cuenta | | |
| 17 | La clave se guarda y no se ve en el fichero | | |
| 18 | Buscar actualizaciones: avisa de betas | | |
| 19 | Canal «Estable» | | |
| 20 | La siguiente beta se instala sola | | |
| 21 | Los registros están sanos | | |
| 22 | Se relanza sola si se cae **(en pruebas)** | | |
| 23 | Arranca con la protección de ficheros **(en pruebas)** | | |

## Antes de empezar

1. **Cierra la app vieja:** clic derecho en el icono → *Salir*. Solo puede haber una en marcha;
   si queda la vieja, la nueva se cierra sin decir nada y estarías probando la anterior.
2. **Descarga la beta** de la [página de releases](https://github.com/carcheky/usagia/releases): la más
   alta marcada como *Pre-release*, fichero `Usagia-Setup-…-win-x64.exe`. Debe traer además
   `checksums.txt` y `checksums.txt.sig`; si faltan esos o el instalador, la release está incompleta.
3. **Instálala.** Si Windows dice que ha protegido el equipo, pulsa *Más información* → *Ejecutar de
   todas formas* (el instalador no lleva certificado de pago).
4. **Comprueba el modo debug:** panel → ⚙ → *Modo debug* marcado → *Guardar*. Y mira abajo que la
   *Versión actual* es la que acabas de instalar.
5. Los registros están en `%APPDATA%\Usagia` (pega esa ruta en la barra del Explorador):
   `debug.log`, `crash.log` (puede no existir), `config.json` y `updater\update.log`.

## Icono y panel

### 1. Arranca y sale el icono
- **Haz:** abre Usagia. Si no ves el icono, mira en la flechita de «iconos ocultos» y arrástralo junto al reloj.
- **Debe pasar:** un solo icono en la bandeja; a los pocos segundos deja de estar gris y toma el color de tu cuota.
- **Si falla:** la app no arranca o no consigue datos.

### 2. Pasar el ratón: solo el texto flotante
- **Haz:** deja el ratón quieto sobre el icono unos segundos, sin hacer clic.
- **Debe pasar:** sale el texto flotante de Windows, que empieza por «Usagia», con las cuentas. **El panel no se abre.**
- **Si falla:** el resumen no se genera o el panel vuelve a abrirse solo al pasar.

### 3. Clic abre y clic cierra
- **Haz:** clic en el icono; espera un segundo; otro clic.
- **Debe pasar:** el primero abre el panel junto al icono; el segundo lo cierra (puede tardar medio segundo). Con el panel abierto no sale texto flotante encima.
- **Si falla:** el clic no se está entendiendo bien; anota cuántos clics hicieron falta.

### 4. Responden los botones y la configuración
- **Haz:** con el panel abierto, pulsa ↻, el botón ❐ (releases) y el nombre de una IA; después ⚙.
- **Debe pasar:** ↻ muestra «actualizando…»; ❐ y el nombre abren el navegador; ⚙ abre la configuración **con tus cuentas y ajustes cargados**.
- **Si falla:** la protección nueva está bloqueando las propias ventanas de la app. Es grave: para y envíalo.

### 5. Panel tapado: el clic lo sube
- **Haz:** sin chincheta, abre el panel, haz clic en otra ventana que lo tape y, antes de 10 segundos, clic en el icono.
- **Debe pasar:** el panel vuelve delante (no se cierra). Otro clic lo cierra.
- **Si falla:** la app no detecta que estaba tapado.

### 6. Se oculta solo a los 10 segundos
- **Haz:** abre el panel y aparta el ratón. Repítelo, vuelve encima antes de los 10 s y quédate.
- **Debe pasar:** la primera vez desaparece a los 10 s; la segunda no se va mientras estés encima.
- **Si falla:** el panel no sabe dónde está el ratón.

### 7. Chincheta: siempre encima
- **Haz:** abre el panel, pulsa 📌, haz clic en otra ventana y espera 15 segundos. Luego quita la chincheta y haz clic en otra ventana.
- **Debe pasar:** fijado, queda encima, no se oculta y abajo pone «Fijado · siempre encima…». Sin chincheta, la otra ventana lo tapa.
- **Si falla:** el panel no cambia bien entre ventana normal y «siempre encima».

### 8. Arrastrar y recordar el sitio
- **Haz:** arrastra el panel a otro sitio, ciérralo con el icono y ábrelo.
- **Debe pasar:** aparece donde lo dejaste.
- **Si falla:** la posición no se está guardando.

### 9. El sitio sobrevive a reiniciar
- **Haz:** clic derecho → *Salir*, abre Usagia otra vez y abre el panel. Al terminar, clic derecho → *Colocar junto al icono*.
- **Debe pasar:** se abre donde lo dejaste (y con la chincheta como estaba); *Colocar junto al icono* lo devuelve a su sitio.
- **Si falla:** los ajustes no se conservan al cerrar.

### 10. No sale en Alt+Tab
- **Haz:** con el panel abierto y fijado, pulsa Alt+Tab y mira también la barra de tareas.
- **Debe pasar:** Usagia no aparece en ninguno de los dos.
- **Si falla:** el panel se está creando como una ventana corriente.

## Datos del panel

### 11. Cuenta atrás en la cabecera
- **Haz:** abre el panel y mira arriba a la derecha durante unos segundos.
- **Debe pasar:** algo como «en 1 min 05 s», bajando segundo a segundo; al llegar a cero, «actualizando…» y vuelve a empezar.
- **Si falla:** el reloj del panel no va con las actualizaciones reales.

### 12. Doble clic en ↻: refresco rápido
- **Haz:** doble clic en ↻. Observa. Después, otro doble clic.
- **Debe pasar:** el botón queda marcado y la cuenta salta a 30 s (o a lo que tengas puesto), **sin** pedir datos en ese momento. El segundo doble clic lo desmarca y vuelve al intervalo normal.
- **Si falla:** el doble clic se toma como clics sueltos y se piden datos de más.

### 13. Destello antes de la animación
- **Haz:** usa alguna IA para gastar algo, cierra el panel, espera unos minutos y ábrelo.
- **Debe pasar:** primero los valores de la última vez; al segundo, lo que cambió destella y **después** la barra y el número se mueven. Lo que no cambió, quieto. (Si en Windows tienes quitados los efectos de animación, no habrá movimiento.)
- **Si falla:** los cambios pasan sin avisar o se animan datos que no han cambiado.

### 14. Barras a todo el ancho
- **Haz:** repasa cada cuota del panel.
- **Debe pasar:** cada barra ocupa todo el ancho en su propia línea, y el porcentaje, el ritmo y la hora de reinicio se leen enteros.
- **Si falla:** el diseño no cabe con tus datos; adjunta una captura.

## Cuentas y claves

### 15. Orden de las cuentas
- **Haz:** ⚙ → mueve una cuenta con ▲ o ▼ → *Guardar*. Mira el panel, el texto flotante y el menú del clic derecho.
- **Debe pasar:** los tres siguen el mismo orden que la configuración (en el texto flotante, las últimas pueden no caber).
- **Si falla:** alguno de los tres ordena por su cuenta; di cuál.

### 16. Selector «Tooltip» por cuenta
- **Haz:** ⚙ → en una cuenta de Claude, Minimax o Antigravity, prueba *5 h*, *Semanal* y *Ambos*, guardando cada vez; cierra el panel y pasa el ratón por el icono.
- **Debe pasar:** respectivamente algo como «42% 5 h», «13% sem» y «42% 5 h · 13% sem». El panel sigue enseñando todo. DeepSeek no tiene selector.
- **Si falla:** la elección no se guarda o el texto flotante no la respeta.

### 17. La clave se guarda y no se ve en el fichero
- **Haz:** ⚙ → *+ Añadir cuenta* (DeepSeek), clave inventada `sk-PRUEBA-123456` → *Guardar*. Sal de la app, ábrela y vuelve a ⚙. En PowerShell: `Select-String "$env:APPDATA\Usagia\config.json" -Pattern 'PRUEBA'`
- **Debe pasar:** la clave sigue en su casilla (botón *Ver*) y el comando **no devuelve nada**; en el fichero aparece como `enc:v1:…`. Tus cuentas de antes siguen dando datos. Después borra la cuenta de prueba (✕) y guarda.
- **Si falla:** si el comando encuentra la clave, está en claro (grave). Si la casilla sale vacía o con un aviso de que no se puede descifrar, no se está leyendo.

## Actualizaciones

### 18. Con una beta, avisa de betas
- **Haz:** ⚙ → canal *Automático* → *Buscar ahora*.
- **Debe pasar:** «Ya tienes la última versión», o el aviso de una **beta** más nueva. Nunca una estable.
- **Si falla:** el canal automático no mira qué tienes instalado.

### 19. Canal «Estable»
- **Haz:** ⚙ → **desmarca** *Instalarla sola al cerrar la app* → canal *Estable* → *Guardar*. No pulses el botón de instalar. Al acabar, vuelve a *Automático*, marca la casilla y guarda.
- **Debe pasar:** dice qué hay en ese canal (hoy, bajar a v1.0.0, avisando de que es más antigua). Como esa versión es anterior a la firma, lo normal es que acabe en «No se pudo preparar la actualización: no se instala: … sin manifiesto», o que diga que no hay instalador. Con una estable firmada, ofrecería *Bajar ahora y reiniciar* y esperaría tu respuesta.
- **Si falla:** si instala sin preguntar, o acepta una versión sin firma, es grave.

### 20. La siguiente beta se instala sola
- **Haz:** cuando salga la beta siguiente a la que tienes, no la instales a mano: *Buscar ahora* → *Instalar ahora y reiniciar*.
- **Debe pasar:** la app se cierra y vuelve en la versión nueva; `update.log` dice «manifiesto de …: manifiesto firmado y valido».
- **Si falla:** la actualización firmada no funciona; envía `update.log`. Instala a mano mientras tanto.

## Estabilidad

### 21. Los registros están sanos
- **Haz:** tras un rato de uso, mira `%APPDATA%\Usagia`.
- **Debe pasar:** `debug.log` no pasa de 1 MB (como mucho hay además `debug.log.1`) y `crash.log` no existe o no tiene líneas de hoy.
- **Si falla:** hay una caída silenciosa o el registro crece sin freno.

### 22. Se relanza sola si se cae (en pruebas)
- **Haz:** Administrador de tareas → pestaña *Detalles* → *Finalizar árbol de procesos* en el `Usagia.exe` más antiguo. Después, aparte, ciérrala con *Salir*.
- **Debe pasar:** tras la caída forzada vuelve sola en unos segundos y deja una línea en `crash.log`; no reintenta sin fin. Con *Salir* **no** vuelve. Si tu beta aún no lo trae, anota «no aplica».
- **Si falla:** la app puede morir sin que te enteres, o no dejarse cerrar.

### 23. Arranca con la protección de ficheros (en pruebas)
- **Haz:** nada especial: es instalar y abrir (punto 1), y abrirla otra vez tras reiniciar el equipo. No modifiques ficheros de la instalación.
- **Debe pasar:** la app arranca las dos veces. La protección impide que arranque si sus ficheros no son los originales.
- **Si falla:** si recién instalada no abre ni sale icono, vuelve a la beta anterior y avisa con la versión.

## Si algo falla

Anota **la hora** y qué hiciste. Las horas de los registros van en horario universal: en España,
una menos que tu reloj en invierno y dos en verano.

| Fichero (en `%APPDATA%\Usagia`) | Para qué | Cómo es |
|---|---|---|
| `debug.log` (y `debug.log.1`) | Datos recibidos y lo que hizo el panel | Un registro por línea (formato JSON) |
| `crash.log` | Caídas | Un registro por línea (formato JSON) |
| `updater\update.log` | Búsqueda, descarga e instalación | Texto corriente |

Para sacar lo útil, en PowerShell:

```powershell
$dir = "$env:APPDATA\Usagia"
# Lo que hizo el panel (clics, chincheta, arrastre, ocultado)
Select-String "$dir\debug.log" -Pattern '"panel"' | Select-Object -Last 30
# Errores al pedir datos
Select-String "$dir\debug.log" -Pattern '"error"' | Select-Object -Last 5
# Caídas y actualizaciones
Get-Content "$dir\crash.log" -Tail 20
Get-Content "$dir\updater\update.log" -Tail 40
```

La línea que importa es la de la hora del fallo (`"timestamp"`). En las del panel, `"panel"` dice qué
pasó: `clic-icono` (con `accion`: abrir, cerrar o subir), `cerrado-por-inactividad`, `fijar`,
`posicion-guardada`, `refresco-rapido`.

**Qué pegar al pedir ayuda:**

1. La versión, el número de la comprobación, qué hiciste, qué esperabas, qué pasó y a qué hora.
2. La salida de los comandos de arriba (las líneas de esa hora y alguna anterior).
3. Una captura, si es algo que se ve.

Antes de pegar, repásalo: lleva nombres de tus cuentas y tus consumos. **No pegues `config.json`
entero ni ninguna clave.**

## Lo que NO se puede comprobar a mano

- Que se rechace una actualización falsificada o firmada con otra clave.
- Que la app no se pueda manipular desde fuera (arrancarla como intérprete o depurador, o cargar otro código).
- Que las ventanas no puedan irse a una página ajena ni atender órdenes de ella.
- Que, sin cifrado disponible en el sistema, la clave se rechace en vez de guardarse en claro.
- Que el instalador lleve solo los guiones que usa.

Eso lo cubren las pruebas automáticas y la revisión del paquete.

## Qué hace falta para cerrar la auditoría

La [auditoría](auditoria-2026-12-07.md) y su [cierre](auditoria-2026-12-07-cierre.md#3-pendiente) dejan
cosas que solo se ven con la app en marcha:

| Pendiente | Se cierra con |
|---|---|
| Las ventanas siguen respondiendo con la protección nueva | 4 |
| Las claves guardadas se siguen leyendo y no quedan en claro | 17 |
| La primera actualización firmada se instala | 20 |
| Relanzado tras una caída **(en pruebas)** | 22 |
| Arranque con la protección de ficheros **(en pruebas)** | 23 |

El aviso de Windows al instalar a mano es un riesgo aceptado: no cuenta como fallo.
