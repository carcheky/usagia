## ADDED Requirements

### Requirement: La barra no cambia de ancho durante la actualización

The system SHALL reservar en cada métrica con barra el hueco del ritmo de cuota aunque no haya
ritmo que mostrar, de modo que la barra mida lo mismo antes y durante la animación, y SHALL
arrancar el relleno de una barra que venía casi vacía en un tramo visible, nunca por encima del
valor nuevo. El valor de la métrica SHALL poder crecer si el texto (por ejemplo en negrita) lo
pide, sin recortarse.

#### Scenario: Aparece el ritmo con datos nuevos
- **WHEN** llegan datos nuevos y se pinta un ritmo ("+23 %/h") en una métrica con barra
- **THEN** la barra mide lo mismo que antes de que llegara el ritmo

#### Scenario: La barra venía vacía
- **WHEN** el valor anterior de una barra era 0 y el nuevo es 40 %
- **THEN** el relleno arranca al menos en el 10 % y la animación termina en el 40 %

#### Scenario: Valor nuevo muy bajo
- **WHEN** el valor anterior era 0 y el nuevo es 3 %
- **THEN** el relleno arranca en el 3 %, no por encima

#### Scenario: Valor en negrita
- **WHEN** el valor "100 % usado" se anima en negrita
- **THEN** el texto se ve entero, sin puntos suspensivos
