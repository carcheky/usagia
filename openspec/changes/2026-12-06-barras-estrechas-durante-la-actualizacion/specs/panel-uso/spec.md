## ADDED Requirements

### Requirement: La barra ocupa el ancho útil de la tarjeta

The system SHALL pintar la barra de cada métrica con porcentaje en su propia línea, debajo de la
etiqueta y el valor, ocupando todo el ancho útil de la tarjeta, y su ancho SHALL ser el mismo
con o sin ritmo y antes, durante y después de actualizarse los datos. El ritmo SHALL ir junto al
valor, no junto a la barra.

#### Scenario: Reposo
- **WHEN** una métrica con porcentaje se pinta sin ritmo
- **THEN** la barra mide el ancho útil de la tarjeta

#### Scenario: Aparece el ritmo con datos nuevos
- **WHEN** llegan datos nuevos y se pinta un ritmo ("+23 %/h") en la métrica
- **THEN** la barra mide lo mismo que antes de que llegara el ritmo

#### Scenario: Métrica sin porcentaje
- **WHEN** una métrica no tiene porcentaje (saldo, tokens)
- **THEN** no lleva barra y se pinta en una sola línea

### Requirement: El relleno no arranca vacío y el valor no se recorta

The system SHALL arrancar el relleno de una barra que venía casi vacía en un tramo visible (al
menos el 10 %), nunca por encima del valor nuevo, y SHALL dejar crecer la caja del valor si el
texto (por ejemplo en negrita) lo pide, sin recortarlo.

#### Scenario: La barra venía vacía
- **WHEN** el valor anterior de una barra era 0 y el nuevo es 40 %
- **THEN** el relleno arranca al menos en el 10 % y la animación termina en el 40 %

#### Scenario: Valor nuevo muy bajo
- **WHEN** el valor anterior era 0 y el nuevo es 3 %
- **THEN** el relleno arranca en el 3 %, no por encima

#### Scenario: Valor en negrita
- **WHEN** el valor "100 % usado" se anima en negrita
- **THEN** el texto se ve entero, sin puntos suspensivos
