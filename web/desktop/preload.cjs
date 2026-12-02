const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopTheme', {
  setPreference: preference => {
    if (['light', 'dark', 'system'].includes(preference)) ipcRenderer.send('theme:set', preference);
  },
});
