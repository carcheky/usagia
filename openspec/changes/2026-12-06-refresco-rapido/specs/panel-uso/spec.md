## ADDED Requirements

### Requirement: Refresco rápido con doble clic

The system SHALL alternar el refresco rápido con un doble clic en el botón de actualizar: activado,
SHALL refrescar cada `fastRefreshSeconds` (30 s por defecto, mínimo 15 s) en lugar de cada
`refreshSeconds`, y otro doble clic SHALL volver al intervalo normal. Alternarlo SHALL NOT
refrescar por sí mismo ni disparar refrescos simples. Mientras esté activo, el botón SHALL verse
marcado con el mismo estilo que la chincheta activa y su tooltip SHALL decir el intervalo. El
estado SHALL guardarse en la clave `fastRefresh` de la configuración y aplicarse al arrancar. La
ventana de configuración SHALL ofrecer el campo «Refresco rápido cada (segundos)», donde un valor
vacío no cambia nada; cambiar el intervalo o el estado SHALL reprogramar el refresco sin reiniciar.

#### Scenario: Activar
- **WHEN** el usuario hace doble clic en el botón de actualizar con el refresco rápido apagado
- **THEN** no se lanza ningún refresco en ese momento, el botón queda marcado y se refresca cada 30 s

#### Scenario: Desactivar
- **WHEN** el usuario vuelve a hacer doble clic con el refresco rápido activo
- **THEN** el botón deja de estar marcado y se vuelve a refrescar cada `refreshSeconds`

#### Scenario: Reiniciar la app
- **WHEN** la app arranca con el refresco rápido activo en la configuración
- **THEN** refresca cada `fastRefreshSeconds` y el botón sale marcado

#### Scenario: Cambiar el intervalo
- **WHEN** el usuario guarda otro valor en «Refresco rápido cada» con el refresco rápido activo
- **THEN** el siguiente refresco llega al cumplirse el intervalo nuevo, sin reiniciar

#### Scenario: Campo vacío o demasiado bajo
- **WHEN** el usuario guarda el campo vacío, o con un valor por debajo de 15
- **THEN** vacío no cambia el valor guardado y un valor menor que 15 se guarda como 15

#### Scenario: Doble clic mientras refresca
- **WHEN** hay un refresco en marcha y el usuario hace doble clic en el botón
- **THEN** el refresco rápido se alterna igual

## MODIFIED Requirements

### Requirement: Otros disparadores de refresco

The system SHALL refrescar además cada `refreshSeconds` en segundo plano (o cada
`fastRefreshSeconds` con el refresco rápido activo) y cada vez que se pulse una vez el botón de
actualizar, con un mínimo de 30 s para el intervalo de fondo normal. El refresco del clic simple
SHALL esperar el umbral de doble clic (500 ms) y SHALL cancelarse si el clic resulta ser parte de
un doble clic. Con un refresco en marcha, un clic simple SHALL NOT pedir otro.

#### Scenario: Botón de actualizar
- **WHEN** el usuario pulsa `↻`
- **THEN** se lanza un refresco, aunque el panel ya haya refrescado al abrirse

#### Scenario: Doble clic
- **WHEN** el usuario hace doble clic en `↻`
- **THEN** no se lanza ningún refresco simple: solo se alterna el refresco rápido
