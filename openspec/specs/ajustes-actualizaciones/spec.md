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
