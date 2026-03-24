const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pureViewApi', {
  showContextMenu: (state) => ipcRenderer.invoke('show-context-menu', state),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  setOpenFileInNewWindow: (value) => ipcRenderer.invoke('set-open-file-in-new-window', value),
  openSettingsWindow: () => ipcRenderer.send('open-settings-window'),
  onContextAction: (callback) => {
    const wrapped = (_event, action) => callback(action);
    ipcRenderer.on('context-action', wrapped);
    return () => ipcRenderer.removeListener('context-action', wrapped);
  },
  onLoadImagePath: (callback) => {
    const wrapped = (_event, fileUrl) => callback(fileUrl);
    ipcRenderer.on('load-image-path', wrapped);
    return () => ipcRenderer.removeListener('load-image-path', wrapped);
  },
  onFullscreenChanged: (callback) => {
    const wrapped = (_event, isFullscreen) => callback(Boolean(isFullscreen));
    ipcRenderer.on('fullscreen-changed', wrapped);
    return () => ipcRenderer.removeListener('fullscreen-changed', wrapped);
  },
  sendWindowCommand: (command) => ipcRenderer.send('window-command', command),
  openImagePaths: (filePaths) => ipcRenderer.send('open-image-paths', filePaths),
  startWindowDrag: (screenX, screenY) => ipcRenderer.send('start-window-drag', { screenX, screenY }),
  updateWindowDrag: (screenX, screenY) => ipcRenderer.send('update-window-drag', { screenX, screenY }),
  endWindowDrag: () => ipcRenderer.send('end-window-drag')
});
