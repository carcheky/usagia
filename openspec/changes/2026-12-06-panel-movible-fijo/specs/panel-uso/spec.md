## ADDED Requirements

### Requirement: Tooltip al pasar el ratón y clic para abrir y cerrar

The system SHALL mostrar solo el tooltip nativo de la bandeja al pasar el ratón por el icono,
SHALL abrir el panel con un clic sobre el icono y cerrarlo con el siguiente clic sobre el icono
(tenga o no la chincheta), y SHALL NOT cerrar el panel al perder el foco ni al hacer clic fuera;
el único cierre automático es el ocultado sin chincheta (requisito «Ocultado automático sin
chincheta»). SHALL vaciar el tooltip nativo mientras el panel esté visible y restaurarlo con los
datos actuales al cerrarlo.

#### Scenario: Pasar el ratón
- **WHEN** el puntero está sobre el icono y el panel está cerrado
- **THEN** se muestra el tooltip del sistema y el panel no se abre

#### Scenario: Pasar el ratón con datos viejos
- **WHEN** el puntero entra en el icono con datos de más de 30 s
- **THEN** se lanza un refresco para dejar el texto del tooltip al día

#### Scenario: Clic con el panel cerrado
- **WHEN** el usuario hace clic en el icono y el panel está cerrado
- **THEN** el panel se abre en su posición guardada o, sin ella, junto al icono

#### Scenario: Clic con el panel abierto
- **WHEN** el usuario hace clic en el icono y el panel está abierto, tenga o no la chincheta
- **THEN** el panel se cierra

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
terminado, para que el panel no siga tapando los clics de lo que hay debajo.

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
- **THEN** el arrastre se da por terminado y el panel vuelve a dejar pasar los clics fuera de él

### Requirement: Chincheta para tenerlo siempre encima

The system SHALL ofrecer una chincheta 📌 en el pie del panel que, pulsada, ponga la ventana
siempre encima (`setAlwaysOnTop(true, 'screen-saver')`) y evite que el panel se oculte solo, y,
sin pulsar, la deje como una ventana normal (`alwaysOnTop` en `false`) que otras ventanas pueden
tapar y que se oculta sola (requisito «Ocultado automático sin chincheta»), aunque al abrirla
SHALL salir arriba. SHALL guardar el estado en la clave `pinned` de la configuración, aplicarlo
al crear la ventana y reflejarlo en el botón desde el arranque.

#### Scenario: Pulsar la chincheta
- **WHEN** el usuario pulsa la chincheta con el panel abierto
- **THEN** el botón queda activo, `pinned` pasa a `true` y la ventana queda siempre encima

#### Scenario: Quitar la chincheta
- **WHEN** el usuario vuelve a pulsar la chincheta
- **THEN** el botón queda inactivo, `pinned` pasa a `false` y la ventana deja de ir siempre encima

#### Scenario: Persistencia
- **WHEN** la app arranca con `pinned: true`
- **THEN** la ventana nace siempre encima y el botón se ve activo al abrir el panel

#### Scenario: Sin chincheta al abrir
- **WHEN** el panel se abre sin chincheta
- **THEN** sale por encima de las demás ventanas, que después pueden taparlo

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

## MODIFIED Requirements

### Requirement: Refresco al abrir el panel

The system SHALL volver a consultar los proveedores al abrir el panel con un clic en el icono si
los datos tienen más de 30 segundos (también al activar la app en macOS).

#### Scenario: Datos con más de 30 s
- **WHEN** el usuario abre el panel y el último refresco fue hace más de 30 s
- **THEN** se lanza un refresco al abrir

#### Scenario: Datos recientes
- **WHEN** el usuario abre el panel y el último refresco fue hace 30 s o menos
- **THEN** no se lanza ningún refresco adicional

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

## REMOVED Requirements

### Requirement: Tooltip nativo y panel
**Reason**: el hover ya no abre el panel en ningún caso, así que el ajuste `hoverMode` (y sus escenarios de modo `tooltip`) no tiene sentido; lo que sigue vigente (tooltip vacío con el panel abierto) pasa al requisito «Tooltip al pasar el ratón y clic para abrir y cerrar».
**Migration**: ninguna: `hoverMode` y `showOnHover` se descartan al leer la configuración; el comportamiento fijo es hover = tooltip, clic = abre o cierra.

### Requirement: Cierre diferido del panel
**Reason**: lo sustituye «Ocultado automático sin chincheta»: 10 s fijos (sin ajuste) y solo sin chincheta, en lugar de 6 s configurables. El ajuste `hoverCloseDelayMs` y su control en la ventana de configuración desaparecen.
**Migration**: `hoverCloseDelayMs` (y el indicador de migración `hoverCloseDelay6s`) se ignoran al leer la configuración y la clave desaparece del fichero en el siguiente guardado.
