# Viabilidad de las ideas S1–S12 (2026-12-14)

> **Para quién:** quien tenga que decidir cuál de las ideas S1–S12 se hace primero, y quien
> coja una de ellas para implementarla.
> **Responde a:** si cada idea es viable, cuánto cuesta de verdad, de qué depende, en qué
> orden conviene hacerlas y cuál es el mínimo de la primera (S1, avisos de umbral).
> **Verificado:** 2026-12-14 · revisión de solo lectura (lectura de código y de
> documentación oficial); **no se llamó a ningún endpoint** ni se ejecutó la app. Los
> `fichero:línea` son del árbol del 2026-12-14 y pueden derivar.
> **No cubre:** la lista original de ideas y hallazgos ([ideas-y-hallazgos-2026-12-12.md](ideas-y-hallazgos-2026-12-12.md)),
> la semántica de los endpoints ([FINDINGS.md](../FINDINGS.md)) ni el estado del proyecto
> ([STATUS.md](../STATUS.md)).

## 1. Hechos del código que condicionan todo

- **El renderer no recibe estado con el panel oculto** (el *broadcast* pasa por
  `canal.offer`, `src/main/main.js` ~:1006). Por eso las alertas, el historial y la
  predicción tienen que vivir en **main**, enganchadas a `refresh()` (`main.js` ~:189-202).
- **`metric.reset` es texto localizado**. Para predecir hace falta un `resetAt` numérico en
  las métricas de los cuatro proveedores.
- **Ids de cuenta en autodetección**: el id es el del proveedor y al guardar pasa a
  `provider:slug` (`src/main/instances.js` ~:78, ~:162-169). Un estado por `instance.id`
  se reinicia al guardar (se trata como primera lectura).
- **Cada proveedor nuevo añade una fila «sin credencial» en autodetección**, y hay tests que
  fijan los 4 proveedores: `scripts/test-accounts.js` (~:51-53 y ~:389),
  `scripts/test-migracion.js` (~:96) y `scripts/test-probe-clean-env.js` (~:57).
- **Hay dos escalas de color distintas**: `availability.THRESHOLDS` (20 % / 50 % de cuota
  *restante*) frente a `http.tone()` (10 % / 30 %).
- **`Notification` no está probada**: la falsa de `scripts/test-main.js` (~:219) devuelve
  `isSupported()` falso.
- **Nadie fija el AUMID de Windows**. Sin verificar si el portable llega a mostrar avisos.
- `notifyUpdate` está en `main.js` ~:624 y su exclusión de Linux en ~:627.

## 2. Veredictos

Esfuerzo: S ≈ horas · M ≈ un día · L ≈ varios días.

| id | Idea | Veredicto | Esfuerzo real |
|---|---|---|---|
| S1 | Avisos de umbral y reposición | **Viable con cambios** | M (S sin interfaz) |
| S2 | Predicción de agotamiento | **Dudosa** | L |
| S3 | Historial JSONL | **Viable con cambios** | M (L con gráfica) |
| S4 | Nuevos proveedores | **Viable con cambios** | M cada uno |
| S5 | Exportar y «Copiar resumen» | **Viable** (dos partes) | S el resumen · M la exportación |
| S6 | Iniciar con el sistema | **Viable con cambios** | S en Windows |
| S7 | Umbrales configurables | **Viable con cambios**, valor bajo | S–M |
| S8 | Atajo global y accesibilidad | aria **viable**; atajo **dudoso** | S (aria) · M (atajo) |
| S9 | Sondeo adaptativo y pausa | **Viable con cambios**, valor bajo | S |
| S10 | Vista compacta / ocultar cuentas | compacta **viable**; ocultar **no** | S–M |
| S11 | Copiar informe de errores | **Viable** | S–M |
| S12 | Paridad en Linux | **Descartar de momento** | L |

### S1 · Avisos de umbral y de reposición
Viable con cambios. Sin interfaz es S; con ajustes en la ventana de configuración, M. El
MVP está en el [§5](#5-mvp-de-s1).

### S2 · Predicción de agotamiento
Dudosa. Depende de S3 (sin muestras no hay tendencia) y de `resetAt`. El uso humano llega a
ráfagas, así que una extrapolación lineal da falsas alarmas, y el %/h que ya calcula el
renderer basta. Solo merece la pena si S3 produce datos que lo justifiquen.

### S3 · Historial local en JSONL
Viable con cambios.
- La poda por fecha exige **reescribir el fichero** con el patrón atómico de `config.js`
  (`.tmp` + `renameSync`); `log-file.appendCapped` no sirve (poda por tamaño).
- Tamaño: ~0,5 MB/día con 12 métricas a 120 s, y ×4 con 30 s. Guardar **solo al cambiar** o
  cada N minutos.
- Privacidad: el README dice «todo se queda en tu equipo». Documentar qué se guarda y
  dónde, y añadir un botón de borrar.
- Con sparkline en la tarjeta pasa a L (`max-height`, renderer, pruebas).

### S4 · Nuevos proveedores
Viable con cambios; M cada uno. Detalle por proveedor en el [§3](#3-s4-por-proveedor).

### S5 · Exportar y «Copiar resumen»
- **«Copiar resumen»**: viable y **no depende de S3**. S: función pura en `summary.js`,
  ítem de menú y `clipboard`.
- **Exportar CSV/JSON**: depende de S3 y de `dialog.showSaveDialog`. M.
- Redactar las etiquetas como en S11.

### S6 · Iniciar con el sistema
Viable con cambios; S en Windows.
- `setLoginItemSettings` solo existe en macOS y Windows.
- El portable debe registrar `PORTABLE_EXECUTABLE_FILE`, no `process.execPath`.
- No llamarlo nunca si `!app.isPackaged`.
- Linux exigiría un `.desktop` escrito a mano.
- Desinstalar puede dejar la entrada del registro (sin verificar).
- Mejor **después** de S1.

### S7 · Umbrales configurables
Viable con cambios; S–M y valor bajo. Puntos a tocar: `availability.js` (~:230, ~:232,
~:283, ~:289) y `main.js` (~:236 y ~:999). Invariante: `critical < warning`. No convertirlo
en «política de color».

### S8 · Atajo global y accesibilidad
- **aria**: viable, S. `role=progressbar` con `aria-valuenow` y una región `aria-live`;
  `card.html` ya tiene `aria-label`/`aria-pressed`.
- **Atajo global**: dudoso, M. `globalShortcut` puede fallar si el atajo está ocupado, y en
  GNOME 50 (Linux) el comportamiento es incierto.

### S9 · Sondeo adaptativo y pausa
Viable con cambios; S y valor bajo. Ya existe `refreshIfStale` al abrir el panel
(`main.js` ~:220). Lo valioso es **refrescar tras `resume`/desbloqueo** de `powerMonitor`.

### S10 · Vista compacta y ocultar cuentas
- Compacta: viable, S–M.
- «Ocultar en el panel manteniendo en el tooltip» contradice la regla del **orden único**:
  no hacerla.

### S11 · Copiar informe de errores
Viable; S–M. Módulo puro `src/main/report.js` con `redact()` que cubra: `sk-ant-oat`,
`sk-ant-api`, `sk-cp-`, `sk-`, `ya29.`, `gho_`, `Bearer`, JWT `eyJ`,
`x-dsh-auth-token`/`Authorization`, `enc:v1:` y rutas con nombre de usuario. Redactar **el
informe entero**, no solo los campos conocidos: `fetchJson` devuelve `data.error.message`
tal cual lo manda el servidor.

### S12 · Paridad en Linux
Descartar de momento; L. Contradice la decisión de no publicar binario Linux, y
`right-click`, `popUpContextMenu` y `getBounds` del icono solo existen en macOS y Windows.

## 3. S4 por proveedor

Todos los endpoints son los que citan la documentación o fuentes de terceros; **ninguno se
ha medido** (hace falta un GET real antes de escribir código).

| Proveedor | Endpoint | Estado | Riesgo |
|---|---|---|---|
| OpenRouter | `GET https://openrouter.ai/api/v1/key` | Documentado (página «API reference · limits» de OpenRouter). Clave normal `sk-or-v1`; devuelve `limit_remaining` y `usage_*`. `/credits` exige clave de gestión: **no usar**. Sin límite en la clave no hay porcentaje: sería un saldo al estilo DeepSeek | Bajo |
| Moonshot/Kimi (saldo) | `GET https://api.moonshot.ai/v1/users/me/balance` | Documentado; `MOONSHOT_API_KEY` | Bajo |
| Kimi Code (membresía) | `GET https://api.kimi.com/coding/v1/usages` | Sin documentación oficial (solo terceros); formato cambiante | Medio |
| Z.ai/GLM | `GET https://api.z.ai/api/monitor/usage/quota/limit` | **No documentado**; según la fuente va con o sin `Bearer`. `limits[]` con `TOKENS_LIMIT`, cuyo `percentage` es **usado** | Medio |
| OpenAI/Codex | `GET https://chatgpt.com/backend-api/wham/usage` | No documentado; usa el token de sesión de ChatGPT de `~/.codex/auth.json` (JWT de vida corta) | **El mayor**: ToS y mantenimiento |
| GitHub Copilot | `GET https://api.github.com/copilot_internal/user` | No documentado; `quota_snapshots.premium_interactions.percent_remaining` es lo que **queda** (hay que invertirlo) | Medio |

**Orden**: OpenRouter y el saldo de Moonshot (documentados), luego Z.ai; Kimi Code y
Copilot solo con medición propia; Codex el último, o no.

**Requisitos de cualquier proveedor nuevo**:
1. Arreglar los 4 tests que fijan «cuatro proveedores» (ver §1).
2. Decidir la autodetección (los proveedores nuevos **no activos por defecto**).
3. Documentar el endpoint en `FINDINGS.md` §1–§2.
4. Cachear por `ctx.instance.id`.
5. Escala fija con `pct100()`, nunca adivinada.

## 4. Dependencias y orden

- S3 → S2 (además de `resetAt`) · S3 → S5 (exportar) · S1 → S7 (S7 reajusta lo que S1
  lee de `availability.THRESHOLDS`) · S11 → S5 (la redacción) · S6 mejor tras S1 ·
  S12 → S1 y S6.
- **Independientes**: S4, S6, S8, S9, S10, S11 y «Copiar resumen».

**Orden recomendado**:
1. S11 · 2. S1 · 3. S6 (Windows) · 4. S8a (aria) y S9 (`resume`) · 5. S3 y después la
exportación de S5 · 6. S4 (OpenRouter, Moonshot, luego Z.ai) · 7. S7, S10 compacta y
«Copiar resumen» · 8. S2 solo si S3 da datos.

**Las tres que no haría**: S12, S2 y S4-Codex.

## 5. MVP de S1

- Notificación nativa **al entrar en crítico y al reponerse**, por cuenta.
- Estado **en memoria**; activado **solo en Windows empaquetado**.
- Solo con `status === 'ok'`: `providerTone` devuelve crítico si `status === 'error'`
  (`availability.js` ~:219), y sin esa guarda un corte de red avisaría.
- **Histéresis**: entra por debajo de 0,20 y sale a partir de 0,25; hacen falta **2
  lecturas seguidas**.
- **Enfriamiento** de 30 min por cuenta y tipo.
- Avisos de *warning* desactivados por defecto. La primera lectura no avisa.
- Módulo puro `src/main/alerts.js`: `createAlerts({ now, thresholds, cooldownMs,
  confirmReadings }).observe(entries)`. El envío real va en `main.js`, junto a
  `notifyUpdate`.
- Clave `alerts` en `config.json`.
- Suite nueva `scripts/test-alerts.js` (con su fila en `scripts/AGENTS.md`) y 3 pruebas en
  `test-main.js` con una `Notification` falsa.

Pruebas propuestas (nombres):
1. la primera lectura no avisa aunque esté crítica;
2. ok→crítico con dos lecturas avisa una vez;
3. una lectura aislada no avisa;
4. error y warning no cambian el estado;
5. no repite el mismo estado;
6. histéresis del 25 %;
7. la reposición avisa una vez;
8. enfriamiento;
9. dos cuentas del mismo proveedor son independientes;
10. una ventana de 5 h agotada no es crítica si queda cuota larga;
11. una ventana larga agotada sí;
12. saldo bajo de DeepSeek es crítico;
13. una cuenta que desaparece se olvida;
14. el cambio de id al guardar cuenta como primera lectura;
15. warning solo si está activado;
16. `enabled=false` no avisa.
