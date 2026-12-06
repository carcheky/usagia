## ADDED Requirements

### Requirement: Búsqueda manual de actualizaciones

The system SHALL buscar actualizaciones a petición del usuario («Buscar ahora» de la ventana de
configuración y «Buscar actualizaciones» del menú del icono) con la misma búsqueda del proceso
principal que la automática, de modo que el aviso del panel, la fase de la actualización y la
zona de la ventana de configuración reflejen el resultado. «Buscar ahora» SHALL usar el canal
elegido en el desplegable aunque no se haya guardado. El ajuste de buscar automáticamente SHALL
apagar solo la búsqueda automática: la manual SHALL funcionar igual y apagarlo SHALL NOT borrar
el aviso existente ni lo ya descargado. Una búsqueda que falle SHALL dejar el estado como estaba.
En el menú, «Actualizar a X» con una versión disponible sin descargar SHALL empezar la descarga.

#### Scenario: Buscar ahora
- **WHEN** el usuario pulsa «Buscar ahora» y hay una versión nueva en el canal del desplegable
- **THEN** la fase pasa a disponible con esa versión y el menú del icono la ofrece

#### Scenario: Búsqueda automática apagada
- **WHEN** la búsqueda automática está apagada y el usuario pide buscar desde el menú o la ventana
- **THEN** se consulta igualmente y el resultado se refleja

#### Scenario: Apagar la búsqueda automática
- **WHEN** hay un aviso de versión nueva y el usuario apaga la búsqueda automática
- **THEN** el aviso sigue en el panel y una búsqueda manual posterior no lo borra

#### Scenario: Actualizar desde el menú
- **WHEN** hay una versión disponible sin descargar en un binario que se actualiza solo y el usuario elige «Actualizar a X»
- **THEN** empieza la descarga

### Requirement: Un campo vacío no cambia el ajuste

The system SHALL tratar un campo numérico vacío de la ventana de configuración (por ejemplo
«Actualizar cada») como «no cambiar», y SHALL NOT guardarlo como 0 ni sustituirlo en silencio por
un valor por defecto.

#### Scenario: Campo vacío
- **WHEN** el usuario guarda la configuración con «Actualizar cada» vacío
- **THEN** el intervalo guardado sigue siendo el que había

## MODIFIED Requirements

### Requirement: Comprobar actualizaciones al mostrar el panel en modo debug

With the debug mode active, the system SHALL comprobar si hay una versión nueva cada vez que el
usuario abra el panel con un clic en el icono (el hover no lo abre ni comprueba nada), con un
enfriamiento que no agote el límite de peticiones del proveedor, sin retrasar la aparición del
panel y sin pisar una descarga o instalación en marcha.

#### Scenario: Debug activo y panel que se muestra
- **WHEN** el modo debug está activo y el usuario abre el panel con un clic
- **THEN** se lanza una comprobación de actualizaciones sin esperar su resultado

#### Scenario: Hover sobre el icono
- **WHEN** el modo debug está activo y el puntero pasa por el icono sin hacer clic
- **THEN** no se comprueba nada

#### Scenario: Dentro del enfriamiento
- **WHEN** el modo debug está activo y la última comprobación al abrir el panel fue hace menos de un minuto
- **THEN** no se lanza otra comprobación

#### Scenario: Sin modo debug
- **WHEN** el modo debug está apagado
- **THEN** abrir el panel no comprueba actualizaciones (solo al arrancar y cada 6 horas)

#### Scenario: Comprobación de actualizaciones desactivada
- **WHEN** el ajuste de comprobar actualizaciones está apagado
- **THEN** abrir el panel no comprueba actualizaciones aunque el modo debug esté activo

#### Scenario: Descarga en marcha
- **WHEN** hay una descarga o una instalación en marcha
- **THEN** la comprobación no pisa la fase
