'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('usagia', {
  onState: (callback) => ipcRenderer.on('state', (_event, payload) => callback(payload)),
  // El panel se abre / se cierra (base de los datos de la ultima visualizacion).
  onShown: (callback) => ipcRenderer.on('card:shown', () => callback()),
  onHidden: (callback) => ipcRenderer.on('card:hidden', () => callback()),
  reportSize: (size) => ipcRenderer.send('card:size', size),
  refresh: () => ipcRenderer.send('card:refresh'),
  // Doble clic en ↻: alterna el refresco rapido (el main guarda el estado).
  fastRefresh: () => ipcRenderer.send('card:fast-refresh'),
  open: (url) => ipcRenderer.send('card:open', url),
  settings: () => ipcRenderer.send('card:settings'),
  // «Releases» y «Fijar»: sin argumentos; el main decide la URL y el valor.
  releases: () => ipcRenderer.send('card:releases'),
  pin: () => ipcRenderer.send('card:pin'),
  // Arrastre del panel (posicion del puntero en pantalla).
  dragStart: (point) => ipcRenderer.send('card:drag-start', point),
  dragMove: (point) => ipcRenderer.send('card:drag-move', point),
  dragEnd: () => ipcRenderer.send('card:drag-end'),
  // Bajar/instalar la actualización (o abrir la release si no se puede sola).
  applyUpdate: () => ipcRenderer.send('card:update'),
  ready: () => ipcRenderer.send('card:ready'),
});
