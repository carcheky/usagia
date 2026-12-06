# ajustes-cuentas Specification

## Purpose
Qué se puede ajustar por cuenta en la ventana de configuración: su orden (que es el del panel, el tooltip y el menú) y la ventana de cuota que muestra el tooltip.

## Requirements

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

### Requirement: Ventana del tooltip por cuenta

The system SHALL ofrecer, en cada cuenta cuyo proveedor tenga ventanas de 5 h y semanal, un selector
«Tooltip» con las opciones Automático, 5 h, Semanal y Ambos, y SHALL NOT ofrecerlo en las cuentas
cuyo proveedor no las tiene (por ejemplo, el saldo de DeepSeek). El valor SHALL guardarse con la
cuenta en la clave `tooltipWindow` (`auto`, `5h`, `weekly` o `both`) al pulsar «Guardar», y
conservarse al reordenar. Una clave ausente o con un valor inválido SHALL tratarse como `auto`.

#### Scenario: Cuenta con ventanas
- **WHEN** la ventana de configuración muestra una cuenta de Claude, Minimax o Antigravity
- **THEN** la cuenta tiene el selector «Tooltip», con el valor guardado o Automático

#### Scenario: Cuenta sin ventanas
- **WHEN** la cuenta es de DeepSeek
- **THEN** no hay selector, y cambiar el proveedor de una cuenta lo muestra u oculta

#### Scenario: Configuración existente
- **WHEN** la configuración no tiene `tooltipWindow` (por ejemplo, una de v1.0.0)
- **THEN** todas las cuentas están en Automático y el tooltip no cambia

#### Scenario: Valor inválido
- **WHEN** `tooltipWindow` trae un valor que no es ninguno de los cuatro
- **THEN** la cuenta se trata como `auto`
