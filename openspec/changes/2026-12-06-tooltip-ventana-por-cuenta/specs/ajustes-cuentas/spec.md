## ADDED Requirements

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
