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