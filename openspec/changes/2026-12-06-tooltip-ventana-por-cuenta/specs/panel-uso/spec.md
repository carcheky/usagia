## ADDED Requirements

### Requirement: Ventana que enseña el tooltip de cada cuenta

The system SHALL enseñar en el tooltip nativo, para cada cuenta, la ventana que ella elija: con
`auto` la más gastada (como siempre), con `5h` la de 5 h, con `weekly` la semanal y con `both` las
dos en la misma línea. Con varios grupos de la misma ventana SHALL tomarse la más gastada, y un tope
con ámbito (extra) SHALL NOT contar. Si la respuesta no trae una ventana elegida, el tooltip SHALL
mostrarla como «— 5 h» o «— sem» junto a lo que haya, sin dejar la línea vacía; si no trae ninguna de
las dos, o la cuenta no las tiene, SHALL usar la línea de siempre. La elección SHALL afectar solo al
tooltip: el panel y el menú de la bandeja no cambian. El tooltip SHALL seguir encajando en el
presupuesto del sistema sin partir líneas y con el marcador de la aplicación en la primera.

#### Scenario: Ambos
- **WHEN** una cuenta tiene `both` y su respuesta trae 5 h al 10 % y semanal al 74 %
- **THEN** su línea del tooltip es `Cuenta: 10% 5 h · 74% sem`

#### Scenario: Ventana ausente
- **WHEN** una cuenta tiene `5h` y la respuesta solo trae la semanal al 40 %
- **THEN** su línea es `Cuenta: — 5 h · 40% sem`

#### Scenario: Guardar en caliente
- **WHEN** el usuario cambia la ventana de una cuenta y pulsa «Guardar»
- **THEN** el tooltip se rehace sin reiniciar y el panel sigue mostrando todas las ventanas

#### Scenario: Reiniciar la app
- **WHEN** la app arranca con una ventana elegida en la configuración
- **THEN** el tooltip la usa
