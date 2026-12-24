# Pruebas a mano: avisos, inicio con Windows, informe, historial y restos

> **Para quién:** quien instala la primera beta con las features del 2026-12-14 (S1, S3, S6, S8a, S9, S11, B-5) en Windows.
> **Responde a:** qué comprobar a mano de esas features y de lo que seguía «sin comprobar» en `STATUS.md`, con qué pasos y qué debe pasar.
> **Verificado:** 2026-12-15 · pasos contrastados con el código y la ventana de ajustes; la pasada con la app instalada (v1.2.0-beta.0001) la hizo el usuario el 2026-12-14; la tabla se revisó el 2026-12-15 (M-22 y M-24 no son verificables a mano). Resultado en la tabla del final: 13 pasan, 9 sin comprobar, 2 no aplicables, ninguno falla.
> **No cubre:** la ronda de la 0036 ([pruebas-manuales.md](pruebas-manuales.md)) ni cómo se programa ([desarrollo.md](desarrollo.md)).

Ve de uno en uno y rellena la tabla del final. Los registros están en `%APPDATA%\Usagia`
(pega esa ruta en el Explorador). Antes: *Salir* de la app vieja, instala la beta (ver
«Antes de empezar» en [pruebas-manuales.md](pruebas-manuales.md#antes-de-empezar)).

## Instalación

### M-01. La beta instala y arranca
- **Qué hacer:** instala la beta más alta marcada *Pre-release*; ábrela; ⚙ y mira la *Versión actual*.
- **Qué debería pasar:** un icono en la bandeja que pasa de gris a color; la versión es la instalada; en ⚙ aparecen los bloques *Avisos de cuota*, *Sistema* e *Historial*.

### M-02. Las claves heredadas siguen leyéndose
- **Qué hacer:** si venías de la 1.0.0 con claves en claro, arranca y mira que tus cuentas dan datos. En PowerShell: `Get-ChildItem "$env:APPDATA\Usagia" -Filter 'config.pre-cifrado-*'`.
- **Qué debería pasar:** las cuentas dan datos y **no queda** ninguna copia `config.pre-cifrado-…` (se borra si se descifra igual). Si queda una, la app lo anotó en el registro: envíalo. Si no venías de la 1.0.0: **sin comprobar a mano** (no se fuerza).

## Avisos de cuota (S1)

### M-03. Los interruptores de avisos
- **Qué hacer:** ⚙ → *Avisos de cuota*: mira las dos casillas, cámbialas, *Guardar*, ábrela otra vez.
- **Qué debería pasar:** la primera viene marcada y la de «en amarillo» desmarcada; lo que guardas se conserva.

### M-04. Notificación real de umbral
- **Qué hacer:** necesita una cuenta con **menos del 20 % de cuota** (la app instalada, no el portable). Con la casilla marcada, mira las notificaciones de Windows durante unos 5 minutos tras bajar de ese punto. No hay forma segura de forzarlo: **solo con cuota real baja** (no toques los umbrales del código).
- **Qué debería pasar:** una notificación de Windows con la cuenta y lo que queda; solo una, no se repite en 30 min. Si arrancas la app con la cuota ya baja, **no** avisa. Con la casilla desmarcada, no avisa. Sin probar hasta hoy.

### M-05. Aviso de reposición
- **Qué hacer:** tras M-04, espera a que la ventana se reinicie (la hora sale en el panel).
- **Qué debería pasar:** una notificación de que la cuota se repuso (queda ≥ 25 %). Solo con cuota real; si no, «sin comprobar».

### M-06. Aviso en amarillo y portable
- **Qué hacer:** marca *Avisarme también en amarillo* y espera a que una cuenta baje de la mitad. Con el **portable**, repite la comprobación de M-04.
- **Qué debería pasar:** una notificación al bajar de la mitad. Con el portable, **no hay garantía**: la notificación depende del identificador de la app (AUMID) y no se ha probado; anota si sale o no.

## Iniciar con Windows (S6)

### M-07. Activar y reiniciar sesión
- **Qué hacer:** ⚙ → *Sistema* → marca *Iniciar Usagia al iniciar sesión en Windows* → *Guardar*. Abre *Configuración de Windows → Aplicaciones → Inicio* y busca Usagia. Cierra sesión y vuelve a entrar.
- **Qué debería pasar:** Usagia aparece en esa lista, activada; tras volver a entrar, el icono sale solo en la bandeja y **el panel no se abre**. La casilla sigue marcada al reabrir ⚙.

### M-08. Desactivar
- **Qué hacer:** desmarca la casilla → *Guardar*, mira la lista de *Inicio* y reinicia sesión.
- **Qué debería pasar:** Usagia ya no está en *Aplicaciones de inicio* y no arranca sola. Si la quitas desde esa lista de Windows, la casilla lo refleja al reabrir ⚙ (se lee del sistema).

### M-09. Portable
- **Qué hacer:** solo si usas el portable: marca la casilla y mira *Aplicaciones de inicio*.
- **Qué debería pasar:** si aparece, apunta al `.exe` portable y no a una carpeta temporal; si la app no se atreve, la casilla sale desactivada con un motivo. Sin probar hasta hoy.

## Informe de errores (S11)

### M-10. Copiar el informe sin datos sensibles
- **Qué hacer:** clic derecho en el icono → *Copiar informe de errores*; pega en el Bloc de notas. Busca (Ctrl+F) `sk-`, `ya29`, `Bearer`, tu nombre de usuario de Windows y tu correo.
- **Qué debería pasar:** salen la versión y unas 40 líneas de cada registro; **ninguna clave ni token** (aparecen tachados); los correos, enmascarados; tu nombre de usuario no aparece en claro. Si ves algo, no lo pegues en ningún sitio y avisa.

## Historial (S3)

### M-11. Se crea `history.jsonl`
- **Qué hacer:** con la casilla *Guardar el historial…* marcada, deja la app 10-15 minutos y mira `%APPDATA%\Usagia\history.jsonl`; ⚙ → *Historial*.
- **Qué debería pasar:** el fichero existe y crece poco (una línea por cambio o cada 10 min); ⚙ muestra su tamaño. Ninguna línea tiene claves.

### M-12. Borrar con confirmación
- **Qué hacer:** *Borrar historial* → primero *Cancelar*; luego otra vez → *Sí, borrar todo*.
- **Qué debería pasar:** con *Cancelar* no se borra nada; con la confirmación, `history.jsonl` queda vacío o desaparece y el tamaño baja a 0.

### M-13. Desactivar
- **Qué hacer:** desmarca la casilla → *Guardar*; borra el historial; espera 10 min.
- **Qué debería pasar:** `history.jsonl` no vuelve a crecer. Al volver a marcarla, sí.

## Accesibilidad (S8a) y refresco al volver (S9)

### M-14. Teclado y foco
- **Qué hacer:** abre el panel y pulsa Tab varias veces.
- **Qué debería pasar:** el foco recorre ⚙, ↻ y 📌 con un **contorno visible**; Intro/Espacio los pulsa.

### M-15. Narrador (opcional)
- **Qué hacer:** Win+Ctrl+Intro (Narrador), recorre el panel.
- **Qué debería pasar:** cada barra se lee como barra de progreso con su valor; al cambiar los datos, el pie se anuncia. Opcional: sin Narrador, «sin comprobar».

### M-16. Refresco tras suspender
- **Qué hacer:** suspende el equipo (o bloquea con Win+L y desbloquea), espera 5 s y abre el panel.
- **Qué debería pasar:** a los ~5 s «actualizando…» y datos nuevos, sin esperar al intervalo normal.

## Estabilidad (B-5) y restos del punto 10 de `STATUS.md`

### M-17. Tooltip B-5 y «Reiniciar Usagia»
- **Qué hacer:** **sin forzarlo**: solo ocurre si el panel cae y el watchdog se rinde. Si te pasa, anota el tooltip y el menú.
- **Qué debería pasar:** el tooltip avisa y el menú ofrece *Reiniciar Usagia*. Hasta entonces: **sin comprobar a mano**.

### M-18. Barra de tareas y `refreshAnchor` lento
- **Qué hacer:** con el icono en la bandeja, abre el panel (no en Alt+Tab, ya probado) y mira la barra de tareas; con el equipo cargado, abre el panel varias veces seguidas.
- **Qué debería pasar:** Usagia no sale en la barra de tareas y el panel abre junto al icono sin tardanza notable.

### M-19. La cuenta atrás al guardar ajustes
- **Qué hacer:** con el panel abierto y la cuenta atrás corriendo, ⚙ → cambia *Actualizar cada* → *Guardar*.
- **Qué debería pasar:** la cuenta atrás se reinicia con el intervalo nuevo, sin quedarse parada ni repetida.

### M-20. ⚙, enlaces y chincheta tapados
- **Qué hacer:** pon otra ventana «siempre encima» sobre el panel; pulsa ⚙, un nombre de IA y 📌 en la parte tapada.
- **Qué debería pasar:** el clic sube el panel y no se pierde; el segundo clic actúa. Si ⚙ o 📌 no responden, anota cuál.

### M-21. Posición tras reiniciar
- **Qué hacer:** arrastra el panel lejos del icono, *Salir*, abre Usagia y abre el panel.
- **Qué debería pasar:** abre donde lo dejaste. *Colocar junto al icono* lo devuelve.

### M-22. Scroll con muchas métricas
- **Qué hacer:** solo se puede ver en una pantalla baja o con muchas cuentas; en una pantalla alta no aparece.
- **Qué debería pasar:** el scroll del panel sale **solo** cuando la tarjeta supera la altura útil de la pantalla: el proceso principal la limita (`src/main/card.js`, `resize(size, limit)`) y la tarjeta lleva `overflow-y: auto` (`src/renderer/card.css`). Con 5 o 6 proveedores en una pantalla alta el panel solo crece y no hay scroll.

### M-23. Destaque durante la animación
- **Qué hacer:** como la 13 de [pruebas-manuales.md](pruebas-manuales.md#13-destello-antes-de-la-animación): gasta algo, espera unos minutos y abre el panel.
- **Qué debería pasar:** lo que cambió destaca mientras se anima la barra; lo que no cambió, quieto.

### M-24. Tooltip de Windows ya pintado
- **Qué hacer:** sin procedimiento práctico a mano: se cubre con pruebas.
- **Qué debería pasar:** el tooltip se actualiza o se retira sin quedarse con datos viejos.

## Si algo falla

Anota la hora, el id (M-NN) y qué hiciste; adjunta, si procede, el informe de M-10
(léelo antes). Qué ficheros mirar y cómo: [pruebas-manuales.md](pruebas-manuales.md#si-algo-falla).

## Resultado

Versión probada: `v1.2.0-beta.0001` · Fecha: `2026-12-14` · tabla revisada el `2026-12-15` (M-22 y M-24 pasan a «no aplicable»: no se pueden comprobar a mano en este equipo).

| id | resultado | notas |
|---|---|---|
| M-01 | pasa |  |
| M-02 | pasa | Sin `config.pre-cifrado-*`; claves de deepseek y minimax con `enc:v1:`; sin avisos en `crash.log`. No se sabe si antes estaban en claro |
| M-03 | pasa |  |
| M-04 | sin comprobar | Sin cuota baja real; notificación real de Windows sin probar |
| M-05 | sin comprobar | Sin reposición real |
| M-06 | sin comprobar | Sin bajar de la mitad; portable/AUMID sin probar |
| M-07 | pasa |  |
| M-08 | pasa |  |
| M-09 | sin comprobar | No usa el portable |
| M-10 | pasa |  |
| M-11 | pasa | `history.jsonl` solo con `t`, `id`, `w`, `pct`; sin claves ni etiquetas |
| M-12 | pasa |  |
| M-13 | sin comprobar | No se probó desactivar el historial |
| M-14 | pasa |  |
| M-15 | sin comprobar | No usa Narrador |
| M-16 | sin comprobar | No se probó suspender/desbloquear |
| M-17 | sin comprobar | El panel no se ha caído |
| M-18 | pasa |  |
| M-19 | pasa |  |
| M-20 | sin comprobar | No se probó con ventana «siempre encima» |
| M-21 | pasa |  |
| M-22 | no aplicable en este equipo (el límite lo cubre test-renderer.js) | El scroll solo sale si la tarjeta supera la altura útil de la pantalla; con 5-6 proveedores en una pantalla alta el panel no desborda |
| M-23 | pasa |  |
| M-24 | no aplicable (no verificable a mano) | Exigía tener el ratón quieto sobre el icono y pulsar ↻ a la vez: no es practicable |
