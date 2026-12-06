# claude-credenciales Specification

## Purpose

Define cómo Usagia mantiene vigente la credencial con la que consulta la cuota de Claude, para
que la fila de Claude no se quede sin cuota por un token caducado mientras la app corre días.

## Requirements

### Requirement: Renovación del token caducado de Claude Code

The system SHALL, cuando el token de Claude Code esté caducado y no haya un token manual, pedirle
a Claude Code que lo renueve ejecutando `claude -p "/usage"`, y SHALL volver a leer las
credenciales antes de consultar la cuota.

#### Scenario: Token caducado y `claude` disponible
- **WHEN** `expiresAt` del token de Claude Code está en el pasado al empezar una consulta
- **THEN** la app ejecuta `claude -p "/usage"` una vez
- **AND** relee `~/.claude/.credentials.json` y usa el token nuevo para la consulta de cuota

#### Scenario: Token vigente
- **WHEN** el token de Claude Code no ha caducado
- **THEN** la app NO ejecuta ningún proceso `claude`

#### Scenario: Token manual
- **WHEN** la cuenta tiene un token OAuth pegado a mano (`sk-ant-oat…`)
- **THEN** la app NO ejecuta ningún proceso `claude`

### Requirement: La renovación no consume cuota ni toca credenciales

The system SHALL NOT escribir en `~/.claude/.credentials.json` ni llamar por su cuenta al
endpoint OAuth de renovación, y SHALL usar solo un comando de Claude Code que no consuma tokens de
IA.

#### Scenario: Comando de renovación
- **WHEN** la app pide la renovación
- **THEN** el comando es `claude -p "/usage"` (sin turno de modelo)
- **AND** la app no abre el fichero de credenciales para escribir

### Requirement: Enfriamiento y tiempo límite de la renovación

The system SHALL limitar los intentos de renovación a uno cada 10 minutos en total (el fichero de
credenciales es uno solo, por muchas cuentas de Claude que haya), y SHALL abortar el comando si
no termina en 30 segundos.

#### Scenario: Renovación fallida
- **WHEN** el comando falla o agota el tiempo y el token sigue caducado
- **THEN** la app no lo vuelve a lanzar hasta pasados 10 minutos
- **AND** la fila de Claude sigue mostrando el respaldo local

#### Scenario: Refrescos seguidos
- **WHEN** hay varios refrescos de la tarjeta dentro del enfriamiento
- **THEN** solo el primero lanza el comando

### Requirement: Motivo visible cuando no se puede renovar

The system SHALL decir en la nota de la tarjeta por qué no se pudo renovar el token, en lenguaje
llano, sin volcar la salida cruda del comando.

#### Scenario: `claude` no está instalado
- **WHEN** el ejecutable `claude` no se encuentra
- **THEN** la nota indica que Claude Code no está instalado o no está en el PATH

#### Scenario: Renovación sin efecto
- **WHEN** el comando termina bien pero el token sigue caducado
- **THEN** la nota indica que la sesión de Claude Code ha caducado y hay que iniciar sesión con `claude`
