## ADDED Requirements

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
