## ADDED Requirements

### Requirement: Comprobar actualizaciones al mostrar el panel en modo debug

With the debug mode active, the system SHALL comprobar si hay una versión nueva cada vez que se
muestre el panel, con un enfriamiento que no agote el límite de peticiones del proveedor, sin
retrasar la aparición del panel y sin pisar una descarga o instalación en marcha.

#### Scenario: Debug activo y panel que se muestra
- **WHEN** el modo debug está activo y el panel pasa de oculto a visible
- **THEN** se lanza una comprobación de actualizaciones sin esperar su resultado

#### Scenario: Dentro del enfriamiento
- **WHEN** el modo debug está activo y la última comprobación al mostrar el panel fue hace menos de un minuto
- **THEN** no se lanza otra comprobación

#### Scenario: Sin modo debug
- **WHEN** el modo debug está apagado
- **THEN** mostrar el panel no comprueba actualizaciones (solo al arrancar y cada 6 horas)

#### Scenario: Comprobación de actualizaciones desactivada
- **WHEN** el ajuste de comprobar actualizaciones está apagado
- **THEN** mostrar el panel no comprueba actualizaciones aunque el modo debug esté activo

#### Scenario: Descarga en marcha
- **WHEN** hay una descarga o una instalación en marcha
- **THEN** la comprobación no pisa la fase