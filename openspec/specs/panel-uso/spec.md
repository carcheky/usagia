# panel-uso Specification

## Purpose
Define cuándo y cómo el panel de uso de Usagia refresca sus datos, cuánto tiempo permanece
abierto y cómo enseña el cambio desde la última visualización, para poder estimar si el consumo
es intensivo.

## Requirements

### Requirement: Refresco al abrir el panel

The system SHALL volver a consultar los proveedores al abrir el panel con un clic en el icono si
los datos tienen más de 30 segundos (también al activar la app en macOS).

#### Scenario: Datos con más de 30 s
- **WHEN** el usuario abre el panel y el último refresco fue hace más de 30 s
- **THEN** se lanza un refresco al abrir

#### Scenario: Datos recientes
- **WHEN** el usuario abre el panel y el último refresco fue hace 30 s o menos
- **THEN** no se lanza ningún refresco adicional

### Requirement: Otros disparadores de refresco

The system SHALL refrescar además cada `refreshSeconds` en segundo plano (o cada
`fastRefreshSeconds` con el refresco rápido activo) y cada vez que se pulse una vez el botón de
actualizar, con un mínimo de 30 s para el intervalo de fondo normal. El refresco del clic simple
SHALL esperar el umbral de doble clic (500 ms) y SHALL cancelarse si el clic resulta ser parte de
un doble clic. Con un refresco en marcha, un clic simple SHALL NOT pedir otro.

#### Scenario: Botón de actualizar
- **WHEN** el usuario pulsa `↻`
- **THEN** se lanza un refresco, aunque el panel ya haya refrescado al abrirse

#### Scenario: Doble clic
- **WHEN** el usuario hace doble clic en `↻`
- **THEN** no se lanza ningún refresco simple: solo se alterna el refresco rápido

### Requirement: Datos de la última visualización primero

The system SHALL enseñar al abrir el panel los datos que había en pantalla cuando se cerró por
última vez, y SHALL animar barras y números hasta los datos actuales pasado 1 segundo desde que
el panel se muestra. Un repintado sin datos nuevos durante la animación (el aviso de
«actualizando» del refresco al abrir) SHALL NOT reiniciarla ni saltar a los valores finales, y
unos datos nuevos que lleguen a mitad SHALL animarse desde donde empezó la animación. Al repintar
o cerrar el panel, el bucle de fotogramas de la animación anterior SHALL cancelarse.

#### Scenario: Datos nuevos disponibles al abrir
- **WHEN** el panel se abre y ya hay datos más nuevos que los de la última visualización
- **THEN** durante el primer segundo se ven los datos de la última visualización
- **AND** después barras y números se animan hasta los datos actuales

#### Scenario: Refresco que termina tarde
- **WHEN** el refresco al abrir termina después de que pase 1 s desde que se mostró el panel
- **THEN** la animación empieza en el momento en que llegan los datos

#### Scenario: Aviso de refresco a mitad de la animación
- **WHEN** la animación está en curso y llega el estado «actualizando» sin datos nuevos
- **THEN** el pie se repinta y la animación sigue sin saltar al valor final

#### Scenario: Datos nuevos a mitad de la animación
- **WHEN** la animación está en curso y llegan datos más nuevos
- **THEN** se anima desde el valor en que empezó la animación hasta los datos nuevos

#### Scenario: Repintar o cerrar a mitad
- **WHEN** el panel se repinta o se cierra con una animación en curso
- **THEN** no queda ningún fotograma ni temporizador de la animación anterior

#### Scenario: Sin visualización previa
- **WHEN** el panel se abre por primera vez desde el arranque
- **THEN** se muestran los datos actuales sin animación

### Requirement: Ritmo de cuota en %/h

The system SHALL mostrar junto a cada métrica en porcentaje el ritmo de uso en %/h, calculado como
la subida del porcentaje desde la última visualización entre las horas transcurridas, y SHALL
mostrarlo solo si el porcentaje ha subido y han pasado al menos 2 minutos.

#### Scenario: Uso con subida
- **WHEN** una métrica pasa del 41 % al 56 % en 1 h 30 min desde la última visualización
- **THEN** el panel enseña +10 %/h junto a esa métrica

#### Scenario: Ventana reiniciada
- **WHEN** el porcentaje actual es menor que el de la última visualización
- **THEN** no se muestra ritmo para esa métrica

#### Scenario: Intervalo corto
- **WHEN** han pasado menos de 2 minutos desde la última visualización
- **THEN** no se muestra ritmo y se conserva la base anterior

### Requirement: Base del ritmo en el último cierre

The system SHALL tomar como base del ritmo y de la animación los datos que había en pantalla al
cerrar el panel por última vez, y SHALL conservar la base anterior mientras no hayan pasado al
menos 2 minutos desde ella, para no medir intervalos de segundos.

#### Scenario: Aperturas seguidas
- **WHEN** el usuario abre y cierra el panel varias veces en menos de 2 minutos
- **THEN** la base del ritmo sigue siendo la de la primera de esas visualizaciones

### Requirement: Los datos en movimiento se destacan

The system SHALL destacar un valor que va a animarse en dos fases: primero SHALL hacerlo destellar
(unos 700 ms, con el número aún en su valor anterior y la barra quieta) para llevar la vista hasta
él, y solo después SHALL empezar a moverlo. La animación SHALL durar 3,6 s y el valor SHALL llevar
una marca mientras se mueve, que SHALL quitarse al terminar. Los indicadores de ritmo ("+N %/h",
"+N/min") SHALL destacarse igual cuando aparecen con datos nuevos. Al repintar o cerrar el panel,
el destello y la animación pendientes SHALL cancelarse.

#### Scenario: Llegan datos nuevos
- **WHEN** llegan datos nuevos y un valor va a animarse
- **THEN** el valor destella primero con el número en su valor anterior y la barra quieta, después arranca la animación de 3,6 s marcado como en movimiento y deja de estarlo al terminar

#### Scenario: Aparece un ritmo con datos nuevos
- **WHEN** llegan datos nuevos y se pinta un indicador de ritmo
- **THEN** el indicador destella y después queda marcado durante la animación, y deja de estarlo al terminar

#### Scenario: Repintado sin datos nuevos
- **WHEN** la tarjeta se repinta con los mismos datos (por ejemplo, el aviso de "actualizando.")
- **THEN** ningún valor ni ritmo destella ni queda marcado y no se vuelve a animar

#### Scenario: Sin animación
- **WHEN** no hay animación (el valor no cambia, el entorno no la soporta o se pide movimiento reducido)
- **THEN** ningún nodo destella ni queda marcado

#### Scenario: El panel se cierra durante el destello
- **WHEN** el panel se cierra mientras un valor destella
- **THEN** no arranca ninguna animación ni queda ningún temporizador pendiente

### Requirement: La barra ocupa el ancho útil de la tarjeta

The system SHALL pintar la barra de cada métrica con porcentaje en su propia línea, debajo de la
etiqueta y el valor, ocupando todo el ancho útil de la tarjeta, y su ancho SHALL ser el mismo
con o sin ritmo y antes, durante y después de actualizarse los datos. El ritmo SHALL ir junto al
valor, no junto a la barra.

#### Scenario: Reposo
- **WHEN** una métrica con porcentaje se pinta sin ritmo
- **THEN** la barra mide el ancho útil de la tarjeta

#### Scenario: Aparece el ritmo con datos nuevos
- **WHEN** llegan datos nuevos y se pinta un ritmo ("+23 %/h") en la métrica
- **THEN** la barra mide lo mismo que antes de que llegara el ritmo

#### Scenario: Métrica sin porcentaje
- **WHEN** una métrica no tiene porcentaje (saldo, tokens)
- **THEN** no lleva barra y se pinta en una sola línea

### Requirement: El relleno no arranca vacío y el valor no se recorta

The system SHALL arrancar el relleno de una barra que venía casi vacía en un tramo visible (al
menos el 10 %), nunca por encima del valor nuevo, y SHALL dejar crecer la caja del valor si el
texto (por ejemplo en negrita) lo pide, sin recortarlo.

#### Scenario: La barra venía vacía
- **WHEN** el valor anterior de una barra era 0 y el nuevo es 40 %
- **THEN** el relleno arranca al menos en el 10 % y la animación termina en el 40 %

#### Scenario: Valor nuevo muy bajo
- **WHEN** el valor anterior era 0 y el nuevo es 3 %
- **THEN** el relleno arranca en el 3 %, no por encima

#### Scenario: Valor en negrita
- **WHEN** el valor "100 % usado" se anima en negrita
- **THEN** el texto se ve entero, sin puntos suspensivos

### Requirement: Tooltip al pasar el ratón y clic para abrir y cerrar

The system SHALL mostrar solo el tooltip nativo de la bandeja al pasar el ratón por el icono,
SHALL abrir el panel con un clic sobre el icono y cerrarlo con el siguiente clic sobre el icono
(tenga o no la chincheta), salvo que otra ventana lo esté tapando (con la chincheta, solo puede
hacerlo otra ventana «siempre encima»): entonces el clic SHALL traerlo al frente sin cerrarlo,
activándolo como una ventana normal, SHALL dejarlo siempre encima solo si tiene la chincheta, y
el ocultado sin chincheta SHALL volver a contar desde ese momento. Si no se puede saber si está
tapado (sin detector en la plataforma, un fallo o más de 1,5 s), el clic SHALL cerrarlo como
siempre. La detección SHALL NOT dejar ningún proceso auxiliar en marcha: se lanza una vez por
clic y, si pasa el tope, se termina. The system SHALL NOT cerrar el panel al perder el foco ni al
hacer clic fuera; el único cierre automático es el ocultado sin chincheta (requisito «Ocultado
automático sin chincheta»). SHALL vaciar el tooltip nativo mientras el panel esté visible y
restaurarlo con los datos actuales al cerrarlo.

#### Scenario: Pasar el ratón
- **WHEN** el puntero está sobre el icono y el panel está cerrado
- **THEN** se muestra el tooltip del sistema y el panel no se abre

#### Scenario: Pasar el ratón con datos viejos
- **WHEN** el puntero entra en el icono con datos de más de 30 s
- **THEN** se lanza un refresco para dejar el texto del tooltip al día

#### Scenario: Clic con el panel cerrado
- **WHEN** el usuario hace clic en el icono y el panel está cerrado
- **THEN** el panel se abre al frente y activo (con el foco) en su posición guardada o, sin ella, junto al icono

#### Scenario: Clic con el panel abierto
- **WHEN** el usuario hace clic en el icono y el panel está abierto y a la vista (ninguna otra ventana lo tapa), tenga o no la chincheta
- **THEN** el panel se cierra, aunque al pulsar el icono haya perdido el foco

#### Scenario: Clic con el panel abierto y tapado
- **WHEN** el usuario hace clic en el icono, el panel está abierto sin chincheta y otra ventana tapa al menos el 10 % de él
- **THEN** el panel sube al frente activado, sin cerrarse y sin pasar por «siempre encima»
- **AND** el ocultado a los 10 s cuenta de nuevo desde ese momento
- **AND** el siguiente clic, ya a la vista, lo cierra

#### Scenario: Clic con la chincheta y tapado por una ventana siempre encima
- **WHEN** el usuario hace clic en el icono, el panel está abierto con la chincheta y otra ventana «siempre encima» tapa al menos el 10 % de él
- **THEN** el panel sube activado por encima de esa ventana sin cerrarse
- **AND** sigue siempre encima
- **AND** el siguiente clic, ya a la vista, lo cierra

#### Scenario: No se sabe si está tapado
- **WHEN** el usuario hace clic con el panel abierto y la detección falla, no existe en la plataforma o tarda más de 1,5 s
- **THEN** el panel se cierra y queda constancia en la traza `clic-icono`
- **AND** no queda ningún proceso de la detección en marcha

#### Scenario: Clic durante la detección
- **WHEN** llega otro clic en el icono mientras se está comprobando si el panel está tapado
- **THEN** ese clic no hace nada

#### Scenario: Perder el foco
- **WHEN** el panel está abierto y el usuario activa otra ventana
- **THEN** el panel no se cierra

#### Scenario: Apartar el ratón con la chincheta
- **WHEN** el panel está abierto con la chincheta y el puntero se aparta del icono y del panel durante 10 minutos
- **THEN** el panel sigue abierto

#### Scenario: Panel abierto
- **WHEN** el panel está visible
- **THEN** el icono no muestra el tooltip del sistema y no tapa los botones del panel

#### Scenario: Refresco con el panel abierto
- **WHEN** un refresco termina con el panel visible
- **THEN** el texto del tooltip se actualiza sin mostrarse hasta que el panel se cierre

#### Scenario: Configuración antigua
- **WHEN** el fichero de configuración todavía contiene `hoverMode`, `showOnHover` o `hoverCloseDelayMs`
- **THEN** se ignoran sin error y desaparecen del fichero en el siguiente guardado

### Requirement: Panel movible con posición guardada

The system SHALL permitir arrastrar el panel desde cualquier punto que no sea un control (botón,
enlace o campo), SHALL guardar la posición en la que lo deja el usuario en la clave
`panelPosition` de la configuración, y SHALL abrirlo en esa posición al reabrirlo y tras reiniciar
la app, tenga o no la chincheta. Al restaurarla SHALL ajustarla al área de trabajo de un monitor
que exista; si el monitor ya no existe, o cambian las pantallas con el panel abierto, SHALL
recolocarlo dentro de la pantalla visible. Sin posición guardada SHALL colocarlo junto al icono.
El menú del icono SHALL ofrecer «Colocar junto al icono», que borra la posición guardada y lo
devuelve al ancla. Un arrastre sin actividad durante 2 s (un `mouseup` perdido) SHALL darse por
terminado, para que no impida el ocultado automático. El panel SHALL NOT ser click-through: recibe
sus clics desde que el puntero entra en él.

#### Scenario: Arrastrar
- **WHEN** el usuario pulsa sobre una fila o un hueco del panel y mueve el puntero
- **THEN** el panel sigue al puntero sin salirse del área de trabajo de la pantalla

#### Scenario: Controles
- **WHEN** el usuario pulsa sobre un botón del panel
- **THEN** el botón actúa y el panel no se arrastra

#### Scenario: Cerrar y reabrir
- **WHEN** el panel movido se cierra con un clic en el icono y se vuelve a abrir, con o sin chincheta
- **THEN** aparece donde lo dejó el usuario

#### Scenario: Reiniciar la app
- **WHEN** la app se reinicia y el usuario abre el panel
- **THEN** aparece donde lo dejó el usuario antes de reiniciar

#### Scenario: Monitor que ya no existe
- **WHEN** la posición guardada cae en un monitor que ya no está, o medio fuera de uno que sí está
- **THEN** el panel se abre entero dentro del área de trabajo de una pantalla existente

#### Scenario: Cambian las pantallas con el panel abierto
- **WHEN** se quita un monitor o cambia la resolución con el panel abierto
- **THEN** el panel se recoloca dentro de la pantalla visible

#### Scenario: Colocar junto al icono
- **WHEN** el usuario elige «Colocar junto al icono» en el menú del icono
- **THEN** se borra la posición guardada y el panel (ahora y al reabrirlo) va junto al icono

#### Scenario: Cambio de contenido con el panel movido
- **WHEN** el panel tiene posición guardada y su contenido cambia de tamaño
- **THEN** conserva su esquina superior izquierda y no vuelve junto al icono

#### Scenario: Arrastre sin soltar
- **WHEN** empieza un arrastre y no llega el final ni ningún movimiento en 2 s
- **THEN** el arrastre se da por terminado sin cerrar el panel

#### Scenario: Primer clic al entrar
- **WHEN** el puntero entra en el panel y el usuario hace clic enseguida
- **THEN** el clic lo recibe el panel, no la ventana de debajo

### Requirement: Chincheta para tenerlo siempre encima

The system SHALL ofrecer una chincheta 📌 en el pie del panel que, pulsada, ponga la ventana
siempre encima (`setAlwaysOnTop(true, 'screen-saver')`) y evite que el panel se oculte solo, y,
sin pulsar, la deje como una ventana normal: activable (`focusable`), con `alwaysOnTop` en `false`
en todo momento (nunca topmost, ni un instante), que se activa al abrirla con el icono y que
cualquier otra ventana a la que se haga clic, incluida la que estaba activa, puede tapar; y que se
oculta sola (requisito «Ocultado automático sin chincheta»). SHALL guardar el estado en la clave
`pinned` de la configuración, aplicarlo al crear la ventana y reflejarlo en el botón desde el
arranque.

#### Scenario: Pulsar la chincheta
- **WHEN** el usuario pulsa la chincheta con el panel abierto
- **THEN** el botón queda activo, `pinned` pasa a `true` y la ventana queda siempre encima

#### Scenario: Quitar la chincheta
- **WHEN** el usuario vuelve a pulsar la chincheta con el panel abierto
- **THEN** el botón queda inactivo, `pinned` pasa a `false`, la ventana deja de ir siempre encima y sigue abierta y activa
- **AND** un clic en cualquier otra ventana, también la que estaba activa antes, la tapa

#### Scenario: Persistencia
- **WHEN** la app arranca con `pinned: true`
- **THEN** la ventana nace siempre encima y el botón se ve activo al abrir el panel

#### Scenario: Sin chincheta al abrir
- **WHEN** el panel se abre sin chincheta con un clic en el icono
- **THEN** sale delante y activo, sin pasar por «siempre encima»
- **AND** un clic en cualquier otra ventana, también la que estaba activa antes, lo tapa

#### Scenario: Valor no válido
- **WHEN** `pinned` en el fichero no es un booleano
- **THEN** se trata como `false`

### Requirement: Ocultado automático sin chincheta

Without the chincheta, the system SHALL ocultar el panel cuando el ratón lleve 10 segundos
seguidos fuera del icono y del panel (constante `AUTO_HIDE_MS`, sin ajuste), también si el ratón
no llegó a entrar en el panel tras abrirlo. SHALL cancelar la cuenta si el ratón vuelve al icono
o al panel (al salir otra vez empieza de cero) y SHALL NOT contar mientras se arrastra el panel.
Con la chincheta el panel SHALL NOT ocultarse solo; pulsarla con el panel abierto SHALL cancelar
la cuenta y quitarla SHALL rearmarla desde cero. El pie del panel SHALL decirlo.

#### Scenario: Apartar el ratón sin chincheta
- **WHEN** el panel está abierto sin chincheta y el ratón pasa 10 s fuera del icono y del panel
- **THEN** el panel se oculta

#### Scenario: Volver antes de tiempo
- **WHEN** el ratón sale, vuelve al panel antes de 10 s y luego sale otra vez
- **THEN** el panel no se oculta hasta 10 s después de la última salida

#### Scenario: Arrastrando
- **WHEN** el usuario arrastra el panel y el puntero va por delante de la ventana durante más de 10 s
- **THEN** el panel no se oculta mientras dura el arrastre

#### Scenario: Fijar y desfijar con la cuenta en marcha
- **WHEN** el usuario pulsa la chincheta con la cuenta en marcha y más tarde la quita
- **THEN** el panel no se oculta mientras tiene la chincheta y se oculta 10 s después de quitarla si el ratón sigue fuera

#### Scenario: Pie del panel
- **WHEN** el panel está abierto sin chincheta
- **THEN** el pie dice que se oculta solo a los 10 s

### Requirement: Acceso a las releases

The system SHALL ofrecer un botón «Releases» en el pie del panel que abra
`https://github.com/carcheky/usagia/releases` en el navegador predeterminado, y el proceso
principal SHALL usar su propia URL y validarla; el renderer SHALL NOT poder indicar la URL.

#### Scenario: Abrir las releases
- **WHEN** el usuario pulsa «Releases»
- **THEN** se abre la página de releases del repositorio en el navegador predeterminado

#### Scenario: URL distinta
- **WHEN** se pide abrir una URL que no es la de releases del repositorio
- **THEN** no se abre

### Requirement: Refresco rápido con doble clic

The system SHALL alternar el refresco rápido con un doble clic en el botón de actualizar: activado,
SHALL refrescar cada `fastRefreshSeconds` (30 s por defecto, mínimo 15 s) en lugar de cada
`refreshSeconds`, y otro doble clic SHALL volver al intervalo normal. Alternarlo SHALL NOT
refrescar por sí mismo ni disparar refrescos simples. Mientras esté activo, el botón SHALL verse
marcado con el mismo estilo que la chincheta activa y su tooltip SHALL decir el intervalo. El
estado SHALL guardarse en la clave `fastRefresh` de la configuración y aplicarse al arrancar. La
ventana de configuración SHALL ofrecer el campo «Refresco rápido cada (segundos)», donde un valor
vacío no cambia nada; cambiar el intervalo o el estado SHALL reprogramar el refresco sin reiniciar.

#### Scenario: Activar
- **WHEN** el usuario hace doble clic en el botón de actualizar con el refresco rápido apagado
- **THEN** no se lanza ningún refresco en ese momento, el botón queda marcado y se refresca cada 30 s

#### Scenario: Desactivar
- **WHEN** el usuario vuelve a hacer doble clic con el refresco rápido activo
- **THEN** el botón deja de estar marcado y se vuelve a refrescar cada `refreshSeconds`

#### Scenario: Reiniciar la app
- **WHEN** la app arranca con el refresco rápido activo en la configuración
- **THEN** refresca cada `fastRefreshSeconds` y el botón sale marcado

#### Scenario: Cambiar el intervalo
- **WHEN** el usuario guarda otro valor en «Refresco rápido cada» con el refresco rápido activo
- **THEN** el siguiente refresco llega al cumplirse el intervalo nuevo, sin reiniciar

#### Scenario: Campo vacío o demasiado bajo
- **WHEN** el usuario guarda el campo vacío, o con un valor por debajo de 15
- **THEN** vacío no cambia el valor guardado y un valor menor que 15 se guarda como 15

#### Scenario: Doble clic mientras refresca
- **WHEN** hay un refresco en marcha y el usuario hace doble clic en el botón
- **THEN** el refresco rápido se alterna igual

### Requirement: Orden de las cuentas en el panel, el tooltip y el menú

The system SHALL mostrar las cuentas en el panel, en el tooltip nativo del icono y en el menú de
la bandeja en el orden guardado en la configuración, sin reordenarlas por proveedor, por nombre, por
urgencia ni por la llegada de las respuestas. Las cuentas desactivadas SHALL no aparecer sin alterar
el orden relativo del resto, y una cuenta sin resultado todavía SHALL conservar su sitio. Al guardar
un orden nuevo, el tooltip y el panel SHALL rehacerse sin reiniciar la app ni esperar al refresco,
y el panel SHALL asociar los datos a cada cuenta por su id, no por su posición.

#### Scenario: Respuestas en desorden
- **WHEN** la respuesta de la última cuenta llega antes que la de la primera
- **THEN** el panel, el tooltip y el menú siguen mostrando la primera cuenta primero

#### Scenario: Guardar otro orden
- **WHEN** el usuario guarda otro orden con el panel o el tooltip ya pintados
- **THEN** el tooltip y el panel salen ya en el orden nuevo, y cada fila conserva los datos de su cuenta

#### Scenario: Panel con datos de la visita anterior
- **WHEN** el usuario reordena y abre el panel mientras se enseñan los datos de la visita anterior
- **THEN** las filas salen en el orden nuevo, cada una con los datos de su cuenta

#### Scenario: Reiniciar la app
- **WHEN** la app arranca con un orden guardado
- **THEN** el panel, el tooltip y el menú usan ese orden

### Requirement: Ventana que enseña el tooltip de cada cuenta

The system SHALL enseñar en el tooltip nativo, para cada cuenta, la ventana que ella elija: con
`auto` la más gastada (como siempre), con `5h` la de 5 h, con `weekly` la semanal y con `both` las
dos en la misma línea. Con varios grupos de la misma ventana SHALL tomarse la más gastada, y un tope
con ámbito (extra) SHALL NOT contar. Si la respuesta no trae una ventana elegida, el tooltip SHALL
mostrarla como «— 5 h» o «— sem» junto a lo que haya, sin dejar la línea vacía; si no trae ninguna de
las dos, o la cuenta no las tiene, SHALL usar la línea de siempre. La elección SHALL afectar solo al
tooltip: el panel y el menú de la bandeja no cambian. El tooltip SHALL seguir encajando en el
presupuesto del sistema sin partir líneas y con el marcador de la aplicación en la primera.

#### Scenario: Ambos
- **WHEN** una cuenta tiene `both` y su respuesta trae 5 h al 10 % y semanal al 74 %
- **THEN** su línea del tooltip es `Cuenta: 10% 5 h · 74% sem`

#### Scenario: Ventana ausente
- **WHEN** una cuenta tiene `5h` y la respuesta solo trae la semanal al 40 %
- **THEN** su línea es `Cuenta: — 5 h · 40% sem`

#### Scenario: Guardar en caliente
- **WHEN** el usuario cambia la ventana de una cuenta y pulsa «Guardar»
- **THEN** el tooltip se rehace sin reiniciar y el panel sigue mostrando todas las ventanas

#### Scenario: Reiniciar la app
- **WHEN** la app arranca con una ventana elegida en la configuración
- **THEN** el tooltip la usa

### Requirement: Cuenta atrás hasta la siguiente actualización

The system SHALL mostrar en la cabecera del panel el tiempo que falta para el siguiente refresco
periódico («en 25 s», «en 1 min 05 s»), con la hora prevista que manda el proceso principal,
actualizado cada segundo mientras el panel está visible y sin temporizadores mientras está oculto.
Durante un refresco SHALL mostrar «actualizando…» y SHALL NOT mostrar valores negativos. La
antigüedad del dato SHALL estar en el `title` de la cabecera; si el último intento falló, no hay
datos, o tienen más de dos intervalos (y más de 5 min), SHALL verse además en el texto.

#### Scenario: Refresco a mano o al abrir
- **WHEN** el usuario pide los datos con ↻ o se refrescan al abrir el panel
- **THEN** la cuenta sigue apuntando al mismo tic del temporizador

#### Scenario: Reprogramación del intervalo
- **WHEN** el usuario alterna el refresco rápido o guarda la configuración
- **THEN** la cuenta empieza de nuevo con el intervalo vigente

#### Scenario: Datos obsoletos
- **WHEN** el último intento falló y el dato es de hace 2 min
- **THEN** la cabecera muestra «hace 2 min · en 25 s» en color de aviso

#### Scenario: Panel oculto
- **WHEN** el panel se cierra
- **THEN** la tarjeta no deja ningún temporizador de la cabecera
