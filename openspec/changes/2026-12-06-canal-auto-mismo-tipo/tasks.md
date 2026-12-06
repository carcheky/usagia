## 1. Canal por tipo

- [ ] 1.1 Pruebas en rojo en `scripts/test-updates.js` (auto beta/estable, `stable` y `beta` explícitos, errores)
- [ ] 1.2 `filterByChannel`: `beta` solo betas; `auto` sigue a la instalada
- [ ] 1.3 Texto de ayuda del desplegable de canal
- [ ] 1.4 Eliminar `sameCode`, `reliableSha` y su log en `main.js`

## 2. Documentación

- [ ] 2.1 README § Actualizaciones, `docs/releases.md` (canales), `docs/migracion-estable.md` (betas y notas de la release)

## 3. Cambiar de canal instala la última de ese canal

- [ ] 3.1 Pruebas en rojo: `checkChannelSwitch` (bajada, subida, ya al día, sin binario, auto, errores)
- [ ] 3.2 `updates.checkChannelSwitch` y `describeRelease`
- [ ] 3.3 `settings:save` dispara la búsqueda solo si el canal cambia a `stable`/`beta`; `main.js` descarga y deja lista
- [ ] 3.4 Zona de actualización: «Bajar a X (la última del canal Estable)» + aviso de ajustes nuevos; mensajes al guardar
- [ ] 3.5 Documentar (README, `docs/releases.md`, `docs/migracion-estable.md`)
