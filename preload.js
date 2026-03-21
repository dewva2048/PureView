const { contextBridge, ipcRenderer } = require('electron');
const { pathToFileURL } = require('url');

contextBridge.exposeInMainWorld('nullViewerApi', {
  showContextMenu: (state) => ipcRenderer.invoke('show-context-menu', state),
  onContextAction: (callback) => {
    const wrapped = (_event, action) => callback(action);
    ipcRenderer.on('context-action', wrapped);
    return () => ipcRenderer.removeListener('context-action', wrapped);
  },
  onLoadImagePath: (callback) => {
    const wrapped = (_event, filePath) => callback(pathToFileURL(filePath).href);
    ipcRenderer.on('load-image-path', wrapped);
    return () => ipcRenderer.removeListener('load-image-path', wrapped);
  },
  sendWindowCommand: (command) => ipcRenderer.send('window-command', command),
  openImagePaths: (filePaths) => ipcRenderer.send('open-image-paths', filePaths),
  startWindowDrag: (screenX, screenY) => ipcRenderer.send('start-window-drag', { screenX, screenY }),
  updateWindowDrag: (screenX, screenY) => ipcRenderer.send('update-window-drag', { screenX, screenY }),
  endWindowDrag: () => ipcRenderer.send('end-window-drag')
});
