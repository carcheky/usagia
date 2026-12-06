## ADDED Requirements

### Requirement: Ordenar las cuentas

The system SHALL permitir ordenar las cuentas en la ventana de configuración con un botón «subir»
y otro «bajar» por cuenta, accesibles (con `aria-label`) y deshabilitados en los extremos
(la primera no sube, la última no baja). El orden SHALL guardarse al pulsar «Guardar», como el resto
de ajustes, y «Cancelar» SHALL descartarlo. Una cuenta nueva SHALL añadirse al final. El orden SHALL
ser el del array `accounts` de la configuración guardada, y reordenar SHALL NOT cambiar el id de
ninguna cuenta.

#### Scenario: Mover una cuenta
- **WHEN** el usuario pulsa «bajar» en la primera cuenta
- **THEN** pasa a ser la segunda, y los botones de los extremos se actualizan, sin guardar nada todavía

#### Scenario: Guardar el orden
- **WHEN** el usuario reordena las cuentas y pulsa «Guardar»
- **THEN** `config.json` guarda las cuentas en ese orden, con los mismos ids, y al reabrir la ventana salen así

#### Scenario: Cancelar
- **WHEN** el usuario reordena las cuentas y pulsa «Cancelar»
- **THEN** el orden guardado no cambia

#### Scenario: Cuenta desactivada
- **WHEN** una cuenta está desactivada
- **THEN** conserva su posición en la lista de la ventana, aunque no salga en el panel

#### Scenario: Configuración existente
- **WHEN** la configuración no trae ningún orden aparte (por ejemplo, una de v1.0.0)
- **THEN** las cuentas mantienen el orden que ya tienen en el array
