## MODIFIED Requirements

### Requirement: Tooltip al pasar el ratón y clic para abrir y cerrar

The system SHALL mostrar solo el tooltip nativo de la bandeja al pasar el ratón por el icono,
SHALL abrir el panel con un clic sobre el icono y cerrarlo con el siguiente clic sobre el icono
(tenga o no la chincheta), salvo que otra ventana lo esté tapando (con la chincheta, solo puede
hacerlo otra ventana «siempre encima»): entonces el clic SHALL traerlo al frente sin cerrarlo y
sin robar el foco, SHALL dejarlo siempre encima solo si tiene la chincheta, y el ocultado sin
chincheta SHALL volver a contar desde ese momento. Si no se puede saber si está tapado (sin
detector en la plataforma, un fallo o más de 1,5 s), el clic SHALL cerrarlo como siempre. La
detección SHALL NOT dejar ningún proceso auxiliar en marcha: se lanza una vez por clic y, si
pasa el tope, se termina. The system SHALL NOT cerrar el panel al perder el foco ni al hacer clic fuera; el único
cierre automático es el ocultado sin chincheta (requisito «Ocultado automático sin chincheta»).
SHALL vaciar el tooltip nativo mientras el panel esté visible y restaurarlo con los datos
actuales al cerrarlo.

#### Scenario: Pasar el ratón
- **WHEN** el puntero está sobre el icono y el panel está cerrado
- **THEN** se muestra el tooltip del sistema y el panel no se abre

#### Scenario: Pasar el ratón con datos viejos
- **WHEN** el puntero entra en el icono con datos de más de 30 s
- **THEN** se lanza un refresco para dejar el texto del tooltip al día

#### Scenario: Clic con el panel cerrado
- **WHEN** el usuario hace clic en el icono y el panel está cerrado
- **THEN** el panel se abre al frente en su posición guardada o, sin ella, junto al icono

#### Scenario: Clic con el panel abierto
- **WHEN** el usuario hace clic en el icono y el panel está abierto y a la vista (ninguna otra ventana lo tapa), tenga o no la chincheta
- **THEN** el panel se cierra

#### Scenario: Clic con el panel abierto y tapado
- **WHEN** el usuario hace clic en el icono, el panel está abierto sin chincheta y otra ventana tapa al menos el 10 % de él
- **THEN** el panel sube al frente sin cerrarse, sin robar el foco y sin quedarse siempre encima
- **AND** el ocultado a los 10 s cuenta de nuevo desde ese momento
- **AND** el siguiente clic, ya a la vista, lo cierra

#### Scenario: Clic con la chincheta y tapado por una ventana siempre encima
- **WHEN** el usuario hace clic en el icono, el panel está abierto con la chincheta y otra ventana «siempre encima» tapa al menos el 10 % de él
- **THEN** el panel sube por encima de esa ventana sin cerrarse ni robar el foco
- **AND** sigue siempre encima
- **AND** el siguiente clic, ya a la vista, lo cierra

#### Scenario: No se sabe si está tapado
- **WHEN** el usuario hace clic con el panel abierto y la detección falla, no existe en la plataforma o tarda más de 1,5 s
- **THEN** el panel se cierra y queda constancia en la traza `clic-icono`
- **AND** no queda ningún proceso de la detección en marcha

#### Scenario: Clic durante la detección
- **WHEN** llega otro clic en el icono mientras se está comprobando si el panel está tapado
- **THEN** ese clic no hace nada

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
