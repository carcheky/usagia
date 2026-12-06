'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('usagiaSettings', {
  get: () => ipcRenderer.invoke('settings:get'),
  save: (payload) => ipcRenderer.invoke('settings:save', payload),
  test: (payload) => ipcRenderer.invoke('settings:test', payload),
  reveal: () => ipcRenderer.invoke('settings:reveal'),
  open: (url) => ipcRenderer.invoke('settings:open', url),
  checkUpdates: () => ipcRenderer.invoke('settings:checkUpdates'),
  applyUpdate: () => ipcRenderer.invoke('settings:applyUpdate'),
  close: () => ipcRenderer.send('settings:close'),
});
