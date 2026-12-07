# Tasks

## 1. Reproducción

- [x] 1.1 Reproducir en Windows real con el `card.js` real, una WinForms lanzada desde la shell y clics reales: abrir fijado, clic en la otra ventana, quitar la chincheta, clic en la otra → el panel sigue delante (z-order y píxel). Verificar: tabla ANTES en docs/panel.md, «Por qué».

## 2. Pruebas

- [x] 2.1 `scripts/test-main.js`: sin chincheta, ventana focusable, `alwaysOnTop` false, `show` + `focus` al abrir y al subir, nunca topmost; quitar la chincheta con el panel abierto deja `alwaysOnTop` false y el panel abierto; con chincheta `alwaysOnTop` true 'screen-saver' y activado; nunca click-through; nadie escucha `blur`. Verificar: en rojo con el `card.js` anterior (9 fallos), en verde con el nuevo.

## 3. Arreglo

- [x] 3.1 `card.js`: `focusable:true`, sin `setIgnoreMouseEvents`, `bringToFront` (`applyAlwaysOnTop` + `show` + `focus`) en `show` y `raise`. Verificar: `node scripts/test.js` (16 suites) y `npm run lint` en verde.

## 4. Documentación

- [x] 4.1 docs/panel.md («Ventana normal» y «Por qué»), README y comentarios. Verificar: `node scripts/test-docs.js`.

## 5. Comprobación manual en Windows real

- [x] 5.1 Con la app instalada: abrir sin chincheta con el icono → el panel queda activo; clic en la ventana que estaba activa → lo tapa; quitar la chincheta con el panel abierto → clic en otra ventana → lo tapa; con chincheta, ninguna ventana normal lo tapa.
  - Comprobado a mano: «funciona, recupera el foco si hago click en él y si hago en el iconito también. funciona el orden. todo parece funcionar. el tooltip también» (usuario, beta.0032, 2026-12-07).
- [ ] 5.2 El panel no sale en la barra de tareas ni en Alt+Tab (o, si sale en Alt+Tab, decidir si importa).
  - **Sin comprobar:** Alt+Tab y barra de tareas no se miraron explícitamente.
- [ ] 5.3 Arrastre, ⚙, enlaces, 📌, ↻ (clic y doble clic), ocultado a los 10 s y clic en el icono con el panel activo (cierra), tapado (sube) y fijado tapado por una ventana «siempre encima» (sube, sin `moveTop`).
  - En parte (2026-12-07): arrastre, ocultado a los 10 s, doble clic en ↻ y clic en el icono, comprobados por el usuario. **Sin comprobación explícita:** ⚙, enlaces y fijado tapado por una ventana «siempre encima».
- [ ] 5.4 Abrir con el icono cuando `refreshAnchor` tarda (≈1 s): el panel sigue saliendo activo y delante.
  - **Sin comprobar** expresamente.
