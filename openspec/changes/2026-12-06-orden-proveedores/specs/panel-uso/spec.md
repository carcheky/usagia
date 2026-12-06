## ADDED Requirements

### Requirement: Orden de las cuentas en el panel, el tooltip y el menú

The system SHALL mostrar las cuentas en el panel, en el tooltip nativo del icono y en el menú de
la bandeja en el orden guardado en la configuración, sin reordenarlas por proveedor, por nombre, por
urgencia ni por la llegada de las respuestas. Las cuentas desactivadas SHALL no aparecer sin alterar
el orden relativo del resto, y una cuenta sin resultado todavía SHALL conservar su sitio. Al guardar
un orden nuevo, el tooltip y el panel SHALL rehacerse sin reiniciar la app ni esperar al refresco,
y el panel SHALL asociar los datos a cada cuenta por su id, no por su posición.

#### Scenario: Respuestas en desorden
- **WHEN** la respuesta de la última cuenta llega antes que la de la primera
- **THEN** el panel, el tooltip y el menú siguen mostrando la primera cuenta primero

#### Scenario: Guardar otro orden
- **WHEN** el usuario guarda otro orden con el panel o el tooltip ya pintados
- **THEN** el tooltip y el panel salen ya en el orden nuevo, y cada fila conserva los datos de su cuenta

#### Scenario: Panel con datos de la visita anterior
- **WHEN** el usuario reordena y abre el panel mientras se enseñan los datos de la visita anterior
- **THEN** las filas salen en el orden nuevo, cada una con los datos de su cuenta

#### Scenario: Reiniciar la app
- **WHEN** la app arranca con un orden guardado
- **THEN** el panel, el tooltip y el menú usan ese orden
