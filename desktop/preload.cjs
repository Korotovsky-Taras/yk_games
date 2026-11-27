const { contextBridge, ipcRenderer } = require('electron');

// API десктоп-обёртки; в браузере window.desktop отсутствует (тип — src/vite-env.d.ts)
contextBridge.exposeInMainWorld('desktop', {
    update: () => ipcRenderer.invoke('desktop:update'),
    version: () => ipcRenderer.invoke('desktop:version'),
    quit: () => ipcRenderer.invoke('desktop:quit'),
});
