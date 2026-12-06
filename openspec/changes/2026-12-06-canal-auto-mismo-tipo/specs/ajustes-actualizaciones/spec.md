## ADDED Requirements

### Requirement: Cada canal de actualización ofrece solo su tipo de versión

The system SHALL ofrecer, en el canal automático, solo versiones del mismo tipo que la instalada
(beta → betas, estable → estables); en el canal «estable», solo estables; y en el canal «beta»,
solo betas.

#### Scenario: Beta instalada y estable más nueva en automático
- **WHEN** hay una beta instalada, el canal es automático y solo hay una estable más nueva
- **THEN** no se ofrece ninguna actualización

#### Scenario: Beta instalada y beta más nueva en automático
- **WHEN** hay una beta instalada, el canal es automático y hay una beta más nueva
- **THEN** se ofrece la beta, aunque exista una estable de número mayor

#### Scenario: Estable instalada y beta más nueva en automático
- **WHEN** hay una estable instalada, el canal es automático y solo hay una beta más nueva
- **THEN** no se ofrece ninguna actualización

#### Scenario: Salir de las betas
- **WHEN** hay una beta instalada, el canal elegido es «estable» y hay una estable más nueva
- **THEN** se ofrece la estable

#### Scenario: Entrar en las betas
- **WHEN** hay una estable instalada, el canal elegido es «beta» y hay una beta más nueva
- **THEN** se ofrece la beta

### Requirement: Cambiar de canal descarga la última versión de ese canal

When the user saves a different update channel (`stable` or `beta`), the system SHALL buscar la
última versión publicada de ese canal con binario para el sistema, descargarla y dejarla lista,
aunque sea más antigua que la instalada, y preguntar antes de instalarla sin instalar nunca sola.
La ventana SHALL decir cuando es una bajada de versión y avisar de que una versión antigua puede
no entender los ajustes nuevos.

#### Scenario: Bajada a la estable desde una beta más nueva
- **WHEN** hay instalada la beta 1.2.0-beta.0003 y se guarda el canal «estable» cuya última es la 1.1.0
- **THEN** se descarga la 1.1.0 y queda lista, y la ventana dice «Bajar a v1.1.0 (la última del canal Estable)» con el aviso de los ajustes nuevos

#### Scenario: Entrar en las betas desde una estable
- **WHEN** hay instalada una estable y se guarda el canal «beta»
- **THEN** se descarga la última beta publicada y queda lista, sin marcarla como bajada

#### Scenario: Instalación
- **WHEN** la versión del canal está lista
- **THEN** solo se instala al pulsar «Instalar ahora» o al cerrar la app si «Instalarla sola al cerrar la app» está activo

#### Scenario: Volver a automático
- **WHEN** se guarda el canal «automático»
- **THEN** no se busca ni se instala nada: rige la regla del mismo tipo que la instalada

#### Scenario: El canal no cambia
- **WHEN** se guarda sin cambiar el canal
- **THEN** no se busca nada

#### Scenario: Ya se tiene la última del canal
- **WHEN** la última versión del canal elegido es la instalada
- **THEN** la ventana dice «Ya tienes la última del canal X» y no ofrece nada

#### Scenario: El canal no tiene binario para el sistema
- **WHEN** ninguna release del canal elegido trae instalador para el sistema
- **THEN** la ventana lo dice con un mensaje claro, sin error ni descarga

#### Scenario: Sin red al cambiar de canal
- **WHEN** falla la búsqueda al cambiar de canal
- **THEN** el canal se guarda igualmente y la ventana cuenta el motivo
