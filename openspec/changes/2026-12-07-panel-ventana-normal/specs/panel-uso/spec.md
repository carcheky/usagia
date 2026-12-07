## MODIFIED Requirements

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
