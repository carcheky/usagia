## 1. Canal por tipo

- [x] 1.1 Pruebas en rojo en `scripts/test-updates.js` (auto beta/estable, `stable` y `beta` explícitos, errores)
- [x] 1.2 `filterByChannel`: `beta` solo betas; `auto` sigue a la instalada
- [x] 1.3 Texto de ayuda del desplegable de canal
- [x] 1.4 Eliminar `sameCode`, `reliableSha` y su log en `main.js`

## 2. Documentación

- [x] 2.1 README § Actualizaciones, `docs/releases.md` (canales), `docs/migracion-estable.md` (betas y notas de la release)

## 3. Cambiar de canal instala la última de ese canal

- [x] 3.1 Pruebas en rojo: `checkChannelSwitch` (bajada, subida, ya al día, sin binario, auto, errores)
- [x] 3.2 `updates.checkChannelSwitch` y `describeRelease`
- [x] 3.3 `settings:save` dispara la búsqueda solo si el canal cambia a `stable`/`beta`; `main.js` descarga y deja lista
- [x] 3.4 Zona de actualización: «Bajar a X (la última del canal Estable)» + aviso de ajustes nuevos; mensajes al guardar
- [x] 3.5 Documentar (README, `docs/releases.md`, `docs/migracion-estable.md`)
- [ ] 3.6 Que el usuario compruebe una bajada de versión por cambio de canal con el instalador real (la plantilla NSIS se leyó, no se ejecutó).
