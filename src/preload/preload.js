'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('usagia', {
  onState: (callback) => ipcRenderer.on('state', (_event, payload) => callback(payload)),
  // El panel se abre / se cierra (base de los datos de la ultima visualizacion).
  onShown: (callback) => ipcRenderer.on('card:shown', () => callback()),
  onHidden: (callback) => ipcRenderer.on('card:hidden', () => callback()),
  reportSize: (size) => ipcRenderer.send('card:size', size),
  refresh: () => ipcRenderer.send('card:refresh'),
  open: (url) => ipcRenderer.send('card:open', url),
  settings: () => ipcRenderer.send('card:settings'),
  // Bajar/instalar la actualización (o abrir la release si no se puede sola).
  applyUpdate: () => ipcRenderer.send('card:update'),
  ready: () => ipcRenderer.send('card:ready'),
});
