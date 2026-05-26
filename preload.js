const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  notify: (title, body) => ipcRenderer.invoke('notify', { title, body }),
  setAlwaysOnTop: (flag) => ipcRenderer.invoke('set-always-on-top', flag),
});
