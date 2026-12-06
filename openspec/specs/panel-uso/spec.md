# panel-uso Specification

## Purpose
Define cuándo y cómo el panel de uso de Usagia refresca sus datos, cuánto tiempo permanece
abierto y cómo enseña el cambio desde la última visualización, para poder estimar si el consumo
es intensivo.

## Requirements

### Requirement: Refresco al abrir el panel

The system SHALL volver a consultar los proveedores al abrir el panel si los datos tienen más de
30 segundos, tanto con el ratón como con clic para fijarlo o al activar la app en macOS.

#### Scenario: Datos con más de 30 s
- **WHEN** el usuario abre el panel y el último refresco fue hace más de 30 s
- **THEN** se lanza un refresco al abrir

#### Scenario: Datos recientes
- **WHEN** el usuario abre el panel y el último refresco fue hace 30 s o menos
- **THEN** no se lanza ningún refresco adicional

### Requirement: Otros disparadores de refresco

The system SHALL refrescar además cada `refreshSeconds` en segundo plano y cada vez que se pulse
el botón de actualizar, con un mínimo de 30 s para el intervalo de fondo.

#### Scenario: Botón de actualizar
- **WHEN** el usuario pulsa `↻`
- **THEN** se lanza un refresco, aunque el panel ya haya refrescado al abrirse

### Requirement: Cierre diferido del panel

The system SHALL mantener el panel abierto 6 segundos después de que el puntero salga del icono y
del panel, y SHALL cancelar el cierre si el puntero vuelve a entrar.

#### Scenario: Ratón fuera
- **WHEN** el puntero sale del icono y del panel sin fijarlo
- **THEN** el panel se cierra a los 6 s

#### Scenario: Ratón de vuelta
- **WHEN** el puntero vuelve al icono o al panel antes de los 6 s
- **THEN** el panel no se cierra

#### Scenario: Ajuste guardado con 400 ms
- **WHEN** la app arranca por primera vez con la migración pendiente y el ajuste guardado vale 400
- **THEN** el ajuste pasa a 6000 y la migración no se repite

### Requirement: Datos de la última visualización primero

The system SHALL enseñar al abrir el panel los datos que había en pantalla cuando se cerró por
última vez, y SHALL animar barras y números hasta los datos actuales pasado 1 segundo desde que
el panel se muestra.

#### Scenario: Datos nuevos disponibles al abrir
- **WHEN** el panel se abre y ya hay datos más nuevos que los de la última visualización
- **THEN** durante el primer segundo se ven los datos de la última visualización
- **AND** después barras y números se animan hasta los datos actuales

#### Scenario: Refresco que termina tarde
- **WHEN** el refresco al abrir termina después de que pase 1 s desde que se mostró el panel
- **THEN** la animación empieza en el momento en que llegan los datos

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

### Requirement: Tooltip nativo y panel

The system SHALL vaciar el tooltip nativo de la bandeja mientras el panel esté visible y
restaurarlo con los datos actuales al cerrarlo, y SHALL ofrecer el ajuste `hoverMode` con los
valores `panel` (por defecto) y `tooltip`.

#### Scenario: Panel abierto
- **WHEN** el panel está visible
- **THEN** el icono no muestra el tooltip del sistema y no tapa los botones del panel

#### Scenario: Refresco con el panel abierto
- **WHEN** un refresco termina con el panel visible
- **THEN** el texto del tooltip se actualiza sin mostrarse hasta que el panel se cierre

#### Scenario: Modo tooltip
- **WHEN** `hoverMode` es `tooltip` y el puntero está sobre el icono
- **THEN** se muestra el tooltip del sistema y el panel no se abre por hover
- **AND** un clic sobre el icono abre y fija el panel

#### Scenario: Modo tooltip, datos viejos
- **WHEN** `hoverMode` es `tooltip` y el puntero entra en el icono con datos de más de 30 s
- **THEN** se lanza un refresco para dejar el texto al día

### Requirement: Los datos en movimiento se destacan

The system SHALL marcar visualmente un valor mientras se anima, para que se distinga del resto, y
SHALL quitar la marca al terminar la animación. Los indicadores de ritmo ("+N %/h", "+N/min")
SHALL marcarse igual cuando aparecen con datos nuevos.

#### Scenario: Llegan datos nuevos
- **WHEN** llegan datos nuevos y un valor se anima
- **THEN** ese valor está marcado mientras dura la animación y deja de estarlo al terminar

#### Scenario: Aparece un ritmo con datos nuevos
- **WHEN** llegan datos nuevos y se pinta un indicador de ritmo
- **THEN** el indicador está marcado durante la animación y deja de estarlo después

#### Scenario: Repintado sin datos nuevos
- **WHEN** la tarjeta se repinta con los mismos datos (por ejemplo, el aviso de "actualizando…")
- **THEN** ningún valor ni ritmo queda marcado y no se vuelve a animar

#### Scenario: Sin animación
- **WHEN** no hay animación (el valor no cambia o el entorno no la soporta)
- **THEN** ningún nodo queda marcado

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
