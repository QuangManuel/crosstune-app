const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('crosstuneDesktop', {
  setFullScreen: (flag) => ipcRenderer.invoke('crosstune:set-fullscreen', Boolean(flag)),
  minimize: () => ipcRenderer.invoke('crosstune:window-control', 'minimize'),
  toggleMaximize: () => ipcRenderer.invoke('crosstune:window-control', 'maximize'),
  close: () => ipcRenderer.invoke('crosstune:window-control', 'close'),
  openExternal: (url) => ipcRenderer.invoke('crosstune:open-external', url),
  onFullScreenChanged: (callback) => {
    const handler = (_event, isFs) => callback(isFs);
    ipcRenderer.on('crosstune:fullscreen-changed', handler);
    return () => ipcRenderer.removeListener('crosstune:fullscreen-changed', handler);
  },
  onMediaKey: (callback) => {
    const handler = (_event, action) => callback(action);
    ipcRenderer.on('crosstune:media-key', handler);
    return () => ipcRenderer.removeListener('crosstune:media-key', handler);
  },
});
