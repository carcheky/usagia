## ADDED Requirements

### Requirement: Tooltip al pasar el ratón y clic para abrir

The system SHALL mostrar solo el tooltip nativo de la bandeja al pasar el ratón por el icono, SHALL
abrir o cerrar el panel con un clic sobre el icono (también si está fijado), y SHALL vaciar el
tooltip nativo mientras el panel esté visible y restaurarlo con los datos actuales al cerrarlo.

#### Scenario: Pasar el ratón
- **WHEN** el puntero está sobre el icono y el panel está cerrado
- **THEN** se muestra el tooltip del sistema y el panel no se abre

#### Scenario: Pasar el ratón con datos viejos
- **WHEN** el puntero entra en el icono con datos de más de 30 s
- **THEN** se lanza un refresco para dejar el texto del tooltip al día

#### Scenario: Clic con el panel cerrado
- **WHEN** el usuario hace clic en el icono y el panel está cerrado
- **THEN** el panel se abre junto al icono

#### Scenario: Clic con el panel abierto
- **WHEN** el usuario hace clic en el icono y el panel está abierto, esté o no fijado
- **THEN** el panel se cierra

#### Scenario: Panel abierto
- **WHEN** el panel está visible
- **THEN** el icono no muestra el tooltip del sistema y no tapa los botones del panel

#### Scenario: Refresco con el panel abierto
- **WHEN** un refresco termina con el panel visible
- **THEN** el texto del tooltip se actualiza sin mostrarse hasta que el panel se cierre

#### Scenario: Configuración antigua
- **WHEN** el fichero de configuración todavía contiene `hoverMode` o `showOnHover`
- **THEN** se ignoran sin error y desaparecen del fichero en el siguiente guardado

### Requirement: Panel movible

The system SHALL permitir arrastrar el panel desde cualquier punto que no sea un control (botón,
enlace o campo), SHALL recordar la posición arrastrada mientras el panel siga abierto o fijado, y
SHALL NOT recolocarlo junto al icono mientras esté movido por el usuario. Al cerrarlo y reabrirlo
sin fijar, SHALL volver junto al icono.

#### Scenario: Arrastrar
- **WHEN** el usuario pulsa sobre una fila o un hueco del panel y mueve el puntero
- **THEN** el panel sigue al puntero sin salirse del área de trabajo de la pantalla

#### Scenario: Controles
- **WHEN** el usuario pulsa sobre un botón del panel
- **THEN** el botón actúa y el panel no se arrastra

#### Scenario: Cambio de contenido con el panel movido
- **WHEN** el panel está movido y su contenido cambia de tamaño
- **THEN** conserva su esquina superior izquierda y no vuelve junto al icono

#### Scenario: Cerrar y reabrir sin fijar
- **WHEN** el panel movido se cierra y se vuelve a abrir sin estar fijado
- **THEN** aparece junto al icono

#### Scenario: Cerrar y reabrir fijado
- **WHEN** el panel movido y fijado se cierra con un clic en el icono y se vuelve a abrir
- **THEN** aparece donde lo dejó el usuario

### Requirement: Panel fijado

The system SHALL ofrecer un botón «Fijar» en el pie del panel que, al activarse, ponga la ventana
siempre encima (`screen-saver`) y evite el cierre automático (el cierre diferido al apartar el ratón
y la pérdida de foco), SHALL guardar el estado en la clave `pinned` de la configuración y SHALL
reflejarlo en el aspecto del botón.

#### Scenario: Fijar
- **WHEN** el usuario pulsa «Fijar» con el panel abierto
- **THEN** el botón queda activo, `pinned` pasa a `true` en la configuración y el panel no se cierra
  al apartar el ratón ni al hacer clic fuera

#### Scenario: Soltar
- **WHEN** el usuario vuelve a pulsar «Fijar»
- **THEN** el botón queda inactivo, `pinned` pasa a `false` y vuelve el cierre diferido

#### Scenario: Persistencia
- **WHEN** la app arranca con `pinned: true`
- **THEN** el panel, al abrirse, ya está fijado y el botón se ve activo

#### Scenario: Valor no válido
- **WHEN** `pinned` en el fichero no es un booleano
- **THEN** se trata como `false`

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

## REMOVED Requirements

### Requirement: Tooltip nativo y panel
**Reason**: el hover ya no abre el panel en ningún caso, así que el ajuste `hoverMode` (y sus escenarios de modo `tooltip`) no tiene sentido; lo que sigue vigente (tooltip vacío con el panel abierto) pasa al requisito «Tooltip al pasar el ratón y clic para abrir».
**Migration**: ninguna: `hoverMode` y `showOnHover` se descartan al leer la configuración; el comportamiento fijo es hover = tooltip, clic = abre o cierra.
