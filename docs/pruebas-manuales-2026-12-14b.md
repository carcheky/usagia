# Pruebas a mano: proveedores nuevos, resumen, exportar, gráfica, colores, compacta y atajo

> **Para quién:** quien instala la beta con las features de la segunda tanda del 2026-12-14 (S4 OpenRouter y Moonshot, S5, S3b, S7, S10 y S8b) en Windows.
> **Responde a:** qué comprobar a mano de esas features, con qué pasos y qué debe pasar. La pasada con la app instalada se hizo el 2026-12-14 y se repasó el 2026-12-15 con la beta 0004 (tabla del final).
> **Verificado:** 2026-12-15 · pasos contrastados con el código y los bloques de `settings.html`; **pasada con la app instalada por el usuario el 2026-12-14** con la beta `v1.2.0-beta.0003` y **repasada el 2026-12-15 con la `v1.2.0-beta.0004`** (resultados en la tabla del final).
> **No cubre:** la primera tanda ([pruebas-manuales-2026-12-14.md](pruebas-manuales-2026-12-14.md)) ni cómo se programa ([desarrollo.md](desarrollo.md)).

Ve de uno en uno y anota el resultado en la tabla del final (las dos rondas están
rellenas: la del 2026-12-14 con la beta 0003 y la del 2026-12-15 con la beta 0004; si
repites una comprobación, actualiza su fila). Los ficheros están en `%APPDATA%\Usagia`
(pega esa ruta en el Explorador). Antes: *Salir* de la app vieja e instala la beta
(ver «Antes de empezar» en [pruebas-manuales.md](pruebas-manuales.md#antes-de-empezar)). Las
features de esta tanda salen a partir de la beta que incluya el commit `9df7907`
(la `v1.2.0-beta.0003` ya las trae todas).

> **Lección:** una prueba manual no puede exigir pasos imposibles ni borrar lo que la
> siguiente necesita; ordénalas por dependencia.

## Proveedores nuevos (S4)

### N-01. No salen solos
- **Qué hacer:** con una configuración sin cuentas de OpenRouter ni Moonshot (y sin `OPENROUTER_API_KEY` / `MOONSHOT_API_KEY`), abre el panel y mira ⚙ → *+ Añadir cuenta*.
- **Qué debería pasar:** el panel no enseña OpenRouter ni Moonshot (ni como «sin credencial»). Ambos están en la lista de *+ Añadir cuenta*, como **OpenRouter** y **Moonshot (Kimi)**.

### N-02. Añadir OpenRouter con clave real
- **Qué hacer:** solo si tienes clave de OpenRouter. ⚙ → *+ Añadir cuenta* → OpenRouter → pega la clave → *Probar* → *Guardar*. *Obtener token* debe abrir `openrouter.ai/settings/keys`.
- **Qué debería pasar:** *Probar* dice que funciona; tras guardar, la tarjeta enseña el límite y el uso de la clave; el nombre abre `openrouter.ai/activity`. La clave se guarda cifrada (`enc:v1:` en `config.json`). Con la cuenta a cero solo se comprueba que enseñe $0.00; las cifras con uso real, cuando haya, se contrastan contra el panel de OpenRouter y se anotan los dos lados si no cuadran.

### N-03. Añadir Moonshot con clave real
- **Qué hacer:** solo si tienes clave de `platform.kimi.ai` (cuenta internacional). Igual que N-02 con Moonshot (Kimi).
- **Qué debería pasar:** *Probar* funciona y la tarjeta enseña el saldo. Solo se consulta `api.moonshot.ai`: una clave del sitio chino no está soportada y, si la pruebas, anota qué mensaje sale. Con la cuenta a cero solo se comprueba que enseñe $0.00 y que Moonshot sale en rojo con «saldo agotado»; las cifras con uso real, cuando haya, se contrastan contra la consola. Sin clave: **sin comprobar a mano**.

### N-04. Clave mala y variable de entorno
- **Qué hacer:** añade una cuenta de OpenRouter o Moonshot con una clave inventada y pulsa *Probar*. Después, si quieres, define `OPENROUTER_API_KEY` (o `MOONSHOT_API_KEY`) en el entorno, reinicia la app y añade la cuenta sin pegar clave.
- **Qué debería pasar:** con la clave inventada, un mensaje de error (no «ok» ni pantalla en blanco). Con la variable y la clave vacía, la cuenta la usa; sin ninguna de las dos, sale *sin credencial*.

## Copiar resumen (S5)

### N-05. Pegar el resumen
- **Qué hacer:** clic derecho en el icono → *Copiar resumen*; pega en el Bloc de notas. Busca (Ctrl+F) `sk-`, `ya29`, `Bearer`, `@` y tu nombre de usuario de Windows.
- **Qué debería pasar:** un texto con una línea por cuenta y el orden del panel; **ni claves, ni tokens, ni correos**. Si ves alguno, no lo pegues en ningún sitio y avisa.

## Exportar historial (S5)

### N-06. Exportar a CSV
- **Qué hacer:** con historial acumulado, clic derecho → *Exportar historial…* → guarda como `.csv`; ábrelo en Excel y en un editor de texto.
- **Qué debería pasar:** el diálogo propone un nombre; la primera fila es `t_iso,id,window,pct,value,unit`; filas ordenadas por fecha; sin claves, etiquetas ni correos (solo el id interno de cada cuenta). Excel separa en columnas.

### N-07. Exportar a JSON
- **Qué hacer:** repite eligiendo `.json` y abre el fichero en un editor.
- **Qué debería pasar:** un JSON válido con las mismas filas y claves que el CSV. Cancelar el diálogo no crea nada ni da error.

### N-08. Sin historial
- **Qué hacer:** desactiva el historial y bórralo (⚙ → *Historial*), guarda y mira el menú del clic derecho.
- **Qué debería pasar:** la entrada sale apagada y como *Exportar historial (sin datos)*; no abre ningún diálogo.

## Gráfica de 24 h (S3b)

### N-09. Aparece con historial
- **Qué hacer:** con el historial activo y la casilla *Mostrar gráfica de las últimas 24 h en la tarjeta* marcada, deja la app unas horas (lo ideal, una mañana) y abre el panel.
- **Qué debería pasar:** cada cuenta con datos suficientes (3 puntos o más) muestra una línea pequeña con el color de su tono. Al principio no hay ninguna: es normal. La línea no se anima.

### N-10. No rompe el panel
- **Qué hacer:** **NO borres el historial antes**: la gráfica necesita ≥ 3 puntos en 24 h por ventana; si acabas de borrarlo, tardas unas horas en volver a verla. Con la gráfica visible, mira el panel con 3 o más cuentas y pasa el scroll de arriba abajo; arrástralo y pulsa ⚙, ↻ y 📌.
- **Qué debería pasar:** el panel sigue con su `max-height` y su barra de desplazamiento; se llega al pie; nada se solapa ni se corta.

### N-11. Se oculta con la casilla
- **Qué hacer:** **NO borres el historial antes**: la gráfica necesita ≥ 3 puntos en 24 h por ventana; si acabas de borrarlo, tardas unas horas en volver a verla. ⚙ → *Historial* → desmarca *Mostrar gráfica…* → *Guardar* y abre el panel. Luego desmarca *Guardar el historial…* con la gráfica marcada.
- **Qué debería pasar:** con la casilla de la gráfica desmarcada, ninguna cuenta pinta línea (el historial sigue acumulando). Con el historial desactivado, tampoco hay gráfica aunque su casilla esté marcada.

## Colores del icono (S7)

### N-12. Cambiar los umbrales
- **Qué hacer:** ⚙ → *Colores del icono*: pon *Amarillo* en 80 y *Rojo* en 60 → *Guardar*. Mira el icono y el punto de cada cuenta. Después vuelve a 50 y 20.
- **Qué debería pasar:** con umbrales altos, el icono y el punto de las cuentas con poca cuota pasan antes a amarillo y a rojo; con 50/20 vuelve a lo de siempre. Las barras de cada ventana **no** cambian de color (conservan su escala).

### N-13. Valores no válidos
- **Qué hacer:** prueba *Amarillo* 3 o 99; *Rojo* mayor que *Amarillo*; rojo a menos de 5 puntos del amarillo; un campo vacío o con letras.
- **Qué debería pasar:** mensaje que lo explica (entre 5 y 95, rojo al menos 5 puntos por debajo) y no se guarda un valor roto; un campo vacío conserva el anterior.

### N-14. Valores por defecto
- **Qué hacer:** cambia los dos y pulsa *Valores por defecto*.
- **Qué debería pasar:** vuelven 50 y 20; tras *Guardar*, el icono recupera el color de siempre.

## Vista compacta (S10)

### N-15. Activar y desactivar
- **Qué hacer:** ⚙ → *Vista* → marca *Vista compacta* → *Guardar* y abre el panel; luego desmárcala.
- **Qué debería pasar:** compacta: una fila por cuenta con la ventana más gastada y el mismo orden que el tooltip y el menú; sin una barra por ventana. Desmarcada: vuelve la tarjeta completa. No hay forma de ocultar cuentas (no está hecho).

### N-16. Aspecto y scroll
- **Qué hacer:** con la vista compacta y 3 o más cuentas, mira el panel, pasa el ratón por los nombres, pulsa un nombre de IA y ↻.
- **Qué debería pasar:** nada cortado ni solapado; el nombre abre la página del proveedor; ↻ refresca; si desborda, hay scroll hasta el pie.

### N-17. Narrador (opcional)
- **Qué hacer:** como M-15 de [la primera tanda](pruebas-manuales-2026-12-14.md#m-15-narrador-opcional), con la vista compacta.
- **Qué debería pasar:** cada fila se lee con su cuenta y su porcentaje. Sin Narrador: «sin comprobar».

## Atajo global (S8b)

### N-18. Activar y pulsar
- **Qué hacer:** ⚙ → *Atajo* → marca *Atajo global para abrir el panel* (el acelerador de serie es `CommandOrControl+Alt+U`) → *Guardar*. Pulsa Ctrl+Alt+U desde otra aplicación.
- **Qué debería pasar:** el estado del bloque dice que el atajo está activo; la pulsación abre el panel y otra lo cierra, igual que un clic en el icono. Con la casilla desmarcada de serie, la pulsación no hace nada.

### N-19. Atajo ocupado
- **Qué hacer:** pon un acelerador que otro programa ya use (por ejemplo `CommandOrControl+Shift+Escape` o el de otra app) y guarda.
- **Qué debería pasar:** el bloque avisa de que está ocupado o no se pudo registrar; la app no se rompe y el resto de ajustes se guardan.

### N-20. Formato no válido
- **Qué hacer:** escribe `Ctrl++`, `hola` o deja solo un modificador (`Alt`) y guarda.
- **Qué debería pasar:** aviso de formato no válido; al reabrir ⚙ queda el acelerador anterior o el de serie, no el roto.

### N-21. Desactivar y salir
- **Qué hacer:** desmarca la casilla → *Guardar* y pulsa el atajo; luego actívalo otra vez, *Salir* de Usagia y pulsa el atajo.
- **Qué debería pasar:** desactivado, la pulsación vuelve a ser de otro programa; tras *Salir*, el atajo queda libre (otra app puede usarlo).

## Si algo falla

Anota la hora, el id (N-NN) y qué hiciste; adjunta, si procede, *Copiar informe de errores*
(léelo antes de pegarlo). Qué ficheros mirar y cómo:
[pruebas-manuales.md](pruebas-manuales.md#si-algo-falla).

## Resultado

Versión probada: `v1.2.0-beta.0004` · Fecha: `2026-12-15` (la ronda del 2026-12-14 se hizo con la `v1.2.0-beta.0003`)

La pasada la hizo **el usuario con la app instalada** (no quien escribió la guía).
«pasa» = se vio lo esperado; «sin comprobar» = no se miró a mano. Las notas son
lo que se vio, sin más.

| id | resultado | notas |
|---|---|---|
| N-01 | pasa | OpenRouter y Moonshot no salen solos; están en *+ Añadir cuenta* |
| N-02 | pasa (a cero; sin uso real) | La cuenta enseña $0.00; no hay uso real que contrastar contra la consola de OpenRouter |
| N-03 | pasa (a cero; sin uso real) | Moonshot sale «saldo agotado» con $0.00 en rojo (lo previsto con saldo 0); sin cifras con uso que contrastar |
| N-04 | pasa | la clave inventada da un error claro; las cuentas reales de OpenRouter y Moonshot salen en el panel con $0.00 |
| N-05 | pasa | el resumen pegado ya sale con «usado» **una sola vez**: «Minimax: ventana 5 h 0% usado · semanal 1% usado» y «Claude: ventana 5 h 6% usado · semanal 79% usado · tokens 24 h 7.2 M»; sin claves ni correos (el «0% usado usado» de la ronda anterior se corrigió en `78a1466`) |
| N-06 | pasa | sale el CSV con la cabecera `t_iso,id,window,pct,value,unit`; cancelar no hace nada |
| N-07 | pasa | sale un JSON válido con las mismas filas; cancelar no hace nada |
| N-08 | pasa | con el historial desactivado y borrado, «Exportar historial (sin datos)» sale apagado y no abre diálogo |
| N-09 | pasa | en lo visible: líneas bajo las barras de Minimax semanal, Claude 5 h y Claude semanal, y el panel no se rompe |
| N-10 | sin comprobar (el historial se borró en N-08; la gráfica reaparece con las horas) | Sin gráfica no se puede mirar el scroll: hacen falta ≥ 3 puntos en 24 h por ventana |
| N-11 | sin comprobar (el historial se borró en N-08; la gráfica reaparece con las horas) | Ídem: sin historial acumulado no hay línea que ocultar |
| N-12 | pasa | umbrales: el icono y el punto de cada cuenta cambian de color |
| N-13 | pasa | validación: avisa y no guarda un valor roto |
| N-14 | pasa | valores por defecto: vuelven 50 y 20 |
| N-15 | pasa | vista compacta: se activa y se desactiva |
| N-16 | pasa | aspecto y scroll de la compacta |
| N-17 | sin comprobar | Narrador |
| N-18 | pasa | el atajo abre el panel y lo cierra |
| N-19 | pasa | el bloque avisa «Ese atajo está ocupado por otra aplicación», que es lo esperado (en la hoja de resultados marcaba «Falla» por error) |
| N-20 | pasa | avisa «Formato no válido» |
| N-21 | pasa | desactivar y salir: el atajo queda libre |

Lo que queda sin mirar: N-10 y N-11 (el historial se borró en N-08; la gráfica reaparece
con las horas) y N-17 (Narrador).
