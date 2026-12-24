'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('usagiaSettings', {
  get: () => ipcRenderer.invoke('settings:get'),
  save: (payload) => ipcRenderer.invoke('settings:save', payload),
  test: (payload) => ipcRenderer.invoke('settings:test', payload),
  reveal: () => ipcRenderer.invoke('settings:reveal'),
  open: (url) => ipcRenderer.invoke('settings:open', url),
  // El canal del desplegable (aunque aun no se haya guardado).
  checkUpdates: (channel) => ipcRenderer.invoke('settings:checkUpdates', channel),
  applyUpdate: () => ipcRenderer.invoke('settings:applyUpdate'),
  clearHistory: () => ipcRenderer.invoke('settings:clearHistory'),
  close: () => ipcRenderer.send('settings:close'),
});
