# ajustes-actualizaciones Specification

## Purpose
Definir qué enseña la zona de actualizaciones de la ventana de configuración de Usagia según el
estado de la actualización, para que el botón de instalar solo aparezca cuando hay algo
instalable y el usuario sepa siempre en qué punto está.

## Requirements

### Requirement: El botón de instalar solo aparece si hay una actualización lista

The system SHALL mostrar el botón "Instalar ahora y reiniciar" solo cuando haya una actualización
descargada y lista para instalar, y SHALL ocultarlo en cualquier otro caso.

#### Scenario: Actualización lista
- **WHEN** hay una actualización descargada y lista para instalar
- **THEN** el botón "Instalar ahora y reiniciar" está visible y se puede pulsar

#### Scenario: No hay ninguna actualización
- **WHEN** no hay ninguna actualización disponible
- **THEN** el botón "Instalar ahora y reiniciar" no aparece

#### Scenario: Hay una actualización pero sin descargar
- **WHEN** se sabe que hay una versión nueva que todavía no se ha descargado
- **THEN** el botón "Instalar ahora y reiniciar" no aparece

### Requirement: El estado de la actualización se enseña

The system SHALL enseñar el estado de la actualización en la ventana de configuración: el
progreso de la descarga mientras se baja y un texto con la versión disponible o el motivo del
fallo cuando no hay nada que instalar.

#### Scenario: Descargando
- **WHEN** la actualización se está descargando
- **THEN** el botón sale visible pero desactivado, con el porcentaje descargado

#### Scenario: Hay una versión disponible
- **WHEN** se sabe que hay una versión nueva que todavía no se ha descargado
- **THEN** se enseña un texto con la versión disponible

#### Scenario: La preparación falló
- **WHEN** la actualización no se pudo descargar o preparar
- **THEN** se enseña el motivo del fallo y no hay botón de instalar

### Requirement: La ventana se entera de los cambios de estado

The system SHALL reflejar en la ventana de configuración los cambios del estado de la
actualización que ocurran mientras la ventana está abierta, sin que el usuario tenga que cerrarla
y volver a abrirla.

#### Scenario: La descarga termina sola
- **WHEN** la descarga termina mientras la ventana está abierta
- **THEN** el botón de instalar aparece sin que el usuario haga nada

#### Scenario: Buscar ahora
- **WHEN** el usuario pulsa "Buscar ahora"
- **THEN** la ventana refleja el estado resultante de la búsqueda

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
