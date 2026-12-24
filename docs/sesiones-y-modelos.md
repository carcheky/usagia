# Varias sesiones, traspasos y modelos

> **Para quién:** agentes y humanos que trabajan en el repo con más de una sesión a la vez, o que van a traspasar o delegar trabajo.
> **Responde a:** cómo se coordinan las sesiones (reservas, `STATUS.md`), cuándo y cómo se traspasa, cómo se comprueba la cuota y qué modelo usar para cada tarea.
> **Verificado:** 2026-12-12 (movido tal cual desde `AGENTS.md`).
> **No cubre:** las reglas de ramas, releases y pruebas, que están en [AGENTS.md](../AGENTS.md).

Puede haber **más de una sesión de DSH trabajando en este repo a la vez** (por
ejemplo, una revisando el código y otra documentando). DSH **no** permite
mensajear entre sesiones raíz distintas: `send_message` solo funciona dentro
del mismo árbol de subagentes. El canal real es el repo.

- **Al empezar, lee `STATUS.md`**: dice qué hizo la otra sesión, qué está a
  medias y qué ficheros tiene reservados.
- **Un fichero, un dueño.** Antes de tocar `README.md`, `FINDINGS.md`,
  `AGENTS.md` o `STATUS.md`, comprueba que ninguna otra sesión los está
  editando (`git status --porcelain` y el log del repo).
- **`STATUS.md` se fusiona, no se sobrescribe.** Si al abrirlo la cabecera
  dice que otra sesión lo está escribiendo, **incorpora su contenido** (lo que
  sepa y tú no) en vez de replacearlo. Si dos sesiones escriben a la vez, gana
  la que mergea.
- **Reserva antes de editar**: anota tu fichero en la tabla *Sesiones activas*
  de `STATUS.md` antes de tocarlo, para que las demás no lo toquen.
- **No commitees trabajo ajeno.** Si hay commits sin pushear de otra sesión,
  déjalos tal cual y anótalos en `STATUS.md`.
- **Actualiza `STATUS.md` al terminar**, con la fecha y lo que cambió.
- Lo que se descubre de un endpoint o de una cuota va a `FINDINGS.md`; lo que
  es estado del proyecto, a `STATUS.md`. No se mezclan.
- **Contexto: traspasa cuando compensa.** Cada turno de una sesión vuelve a leer
  todo su historial, así que una conversación larga encarece cada paso (una llegó
  a leer 234 millones de tokens de caché). Cuando lo que queda sea corto (integrar,
  publicar, cerrar) y la sesión ya lleve mucho contexto, **traspasa a una sesión
  nueva** con la skill `session-handoff`:
  1. Escribe un prompt autosuficiente: el estado verificado, los hashes de los
     commits, los ids de las sesiones y las trampas conocidas.
  2. Lanza la nueva con un título legible.
  3. **Deja de escribir en el repo** y espera a que el usuario confirme.
  4. **Al terminar el traspaso, archiva la sesión origen**: `PATCH
     /api/session/<id>` con el cuerpo `{"archived":true}`. Es reversible con
     `false` (decisión del usuario el 2026-12-07: se archiva sola, sin esperar
     confirmación).

  Solo una sesión escribe en el repo: **la nueva es la propietaria**.
- **Antes de traspasar, comprueba que el modelo destino tiene cuota.** Traspasar
  a un modelo sin cuota deja la sesión nueva clavada y el trabajo parado sin que
  nadie lo note (pasó el 2026-12-07: se traspasó a Sonnet con la ventana de
  5 horas de Claude al 100 %).
  1. **Comprueba la cuota** antes de lanzar la sesión destino. Para Claude:
     `claude -p "/usage"` (devuelve «Current session: N% used» y «Current week:
     N% used»). Para los de pago por token (deepseek) no hace falta: no tienen
     ventana de cuota.
  2. **Si el modelo destino no tiene cuota, NO traspases**: **programa el
     traspaso** con una automatización para la hora en que se reponga o, si el
     trabajo lo permite, traspasa a otro modelo que sí tenga cuota
     (preguntando antes al usuario).
  3. **Al reanudar, comprueba de nuevo la cuota** antes de dar por bueno el
     relevo.
- **Tarea barata y medible, a subagentes muy baratos.** Si una comprobación es
  barata, objetiva y repetible (contar, verificar un hash, contrastar un
  manifiesto, revisar que un índice de documentación esté al día, sondear el estado
  de una release), **no la hagas en la sesión que orquesta**. Delégala en un
  subagente del modelo más barato disponible y acepta su tabla de datos: así se
  puede repetir muchas veces sin que la sesión principal pague su historial.
  - **La sesión principal** decide qué se delega, comprueba el resumen y actúa.
  - **El subagente solo mide**, con un formato de salida fijo para que sus informes
    se puedan comparar entre repeticiones:

    | comprobación | resultado | valor |
    |---|---|---|

  No se delega el criterio ni la decisión: solo la medición.
- **Modelos: cómo se paga y para qué.** Datos del usuario: el catálogo de la app
  no expone precios.

  | Modelo | Cómo se paga | Límite |
  |---|---|---|
  | `deepseek/deepseek-flash` | Por token: 0,15 entrada / 0,60 salida por millón; 0,015 la lectura de caché | **Sin ventana de cuota**: siempre disponible |
  | `minimax-coding-plan/MiniMax-M3.1-Flash` | Mismo precio por token, pero es un plan con bolsa de tokens: coste marginal cero mientras dure | La bolsa **se puede agotar** a mitad de una tanda |
  | `claude-agent/*` | Suscripción: sin coste por token | Ventana de 5 horas y tope semanal |

  En las tareas largas manda el coste de **leer la caché**, no el de generar.

  **Criterio:** *flash* para lo mecánico, medible y repetible (muchas llamadas y un
  formato de salida fijo). **Sonnet** para lo que exige criterio: código, revisión,
  auditoría y decisiones. **Opus** solo donde un error sale caro. Si el *flash* se
  agota o falla, se cambia a otro *flash* antes de subir de modelo.
