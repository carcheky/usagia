# Spec Delta

## Purpose

Definir qué enseña el panel de uso (la tarjeta de Usagia) y cómo, para que el usuario vea de un
vistazo qué datos están cambiando.

## ADDED Requirements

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