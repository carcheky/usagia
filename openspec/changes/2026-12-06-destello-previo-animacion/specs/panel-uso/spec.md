## MODIFIED Requirements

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
