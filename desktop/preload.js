const { contextBridge, ipcRenderer } = require('electron');

// API десктоп-обёртки; в браузере window.desktop отсутствует
contextBridge.exposeInMainWorld('desktop', {
    update: () => ipcRenderer.invoke('desktop:update'),
});
