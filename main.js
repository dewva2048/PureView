const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { fileURLToPath, pathToFileURL } = require('url');

const SUPPORTED_EXT = new Set(['.png', '.jpg', '.jpeg', '.bmp', '.gif', '.tif', '.tiff', '.ico', '.webp']);
const IS_WINDOWS = process.platform === 'win32';
const IS_MAC = process.platform === 'darwin';
const DEFAULT_SETTINGS = {
  openFileInNewWindow: false
};

let mainWindow = null;
let settingsWindow = null;
let pendingFilePaths = [];
let appSettings = { ...DEFAULT_SETTINGS };
let windowDragState = {
  active: false,
  windowId: null,
  startMouseX: 0,
  startMouseY: 0,
  startWindowX: 0,
  startWindowY: 0
};

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
}

function isImageFile(filePath) {
  if (!filePath) return false;
  return SUPPORTED_EXT.has(path.extname(filePath).toLowerCase());
}

function getSettingsFilePath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function loadSettings() {
  try {
    const settingsFilePath = getSettingsFilePath();
    if (!fs.existsSync(settingsFilePath)) {
      appSettings = { ...DEFAULT_SETTINGS };
      return;
    }

    const raw = fs.readFileSync(settingsFilePath, 'utf-8');
    const parsed = JSON.parse(raw);
    appSettings = {
      ...DEFAULT_SETTINGS,
      ...parsed
    };
  } catch {
    appSettings = { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  try {
    const settingsFilePath = getSettingsFilePath();
    fs.writeFileSync(settingsFilePath, JSON.stringify(appSettings, null, 2), 'utf-8');
  } catch {
    // Ignore persistence errors and keep app running.
  }
}

function normalizeCandidatePath(value) {
  if (typeof value !== 'string') return null;

  let input = value.trim();
  if (!input) return null;

  if ((input.startsWith('"') && input.endsWith('"')) || (input.startsWith("'") && input.endsWith("'"))) {
    input = input.slice(1, -1).trim();
  }

  if (!input) return null;
  if (input.startsWith('-')) return null;

  let normalized = input;

  try {
    if (/^file:\/\//i.test(normalized)) {
      normalized = fileURLToPath(normalized);
    }
  } catch {
    return null;
  }

  if (!path.isAbsolute(normalized)) {
    normalized = path.resolve(normalized);
  }

  if (!isImageFile(normalized)) return null;
  if (!fs.existsSync(normalized)) return null;

  return normalized;
}

function resolveStartupImages(argv) {
  return argv
    .map(normalizeCandidatePath)
    .filter((filePath) => Boolean(filePath));
}

function toImageFileUrl(filePath) {
  const normalized = normalizeCandidatePath(filePath);
  if (!normalized) return null;
  return pathToFileURL(normalized).href;
}

function createWindow(initialFilePath = null) {
  const winOptions = {
    width: 1100,
    height: 760,
    minWidth: 420,
    minHeight: 280,
    frame: false,
    transparent: false,
    backgroundColor: '#101010',
    fullscreenable: true,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  };

  if (IS_WINDOWS) {
    winOptions.roundedCorners = false;
    winOptions.simpleFullscreen = true;
  } else if (IS_MAC) {
    winOptions.simpleFullscreen = false;
  }

  const win = new BrowserWindow(winOptions);
  const initialImageUrl = toImageFileUrl(initialFilePath);
  const query = initialImageUrl ? { image: initialImageUrl } : undefined;

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'), query ? { query } : undefined);

  win.on('enter-full-screen', () => {
    win.webContents.send('fullscreen-changed', true);
  });

  win.on('leave-full-screen', () => {
    win.webContents.send('fullscreen-changed', false);
  });

  win.on('focus', () => {
    mainWindow = win;
  });

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0] || null;
    }
  });

  mainWindow = win;
  return win;
}

function createSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus();
    return settingsWindow;
  }

  settingsWindow = new BrowserWindow({
    width: 680,
    height: 520,
    minWidth: 560,
    minHeight: 420,
    frame: true,
    show: false,
    title: 'PureView 設定',
    autoHideMenuBar: true,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  settingsWindow.loadFile(path.join(__dirname, 'renderer', 'settings.html'));
  settingsWindow.once('ready-to-show', () => {
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.show();
      settingsWindow.focus();
    }
  });

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });

  return settingsWindow;
}

function openImagesInNewWindows(filePaths) {
  const images = filePaths
    .map(normalizeCandidatePath)
    .filter((filePath) => Boolean(filePath));
  if (images.length === 0) return;

  for (const imagePath of images) {
    createWindow(imagePath);
  }
}

function openImagesInWindows(filePaths) {
  const images = filePaths
    .map(normalizeCandidatePath)
    .filter((filePath) => Boolean(filePath));
  if (images.length === 0) return;

  const windows = BrowserWindow.getAllWindows();
  if (windows.length === 0) {
    createWindow(images[0]);
    for (const imagePath of images.slice(1)) {
      createWindow(imagePath);
    }
    return;
  }

  const focused = BrowserWindow.getFocusedWindow() || windows[0];
  const firstUrl = toImageFileUrl(images[0]);
  if (firstUrl) {
    focused.webContents.send('load-image-path', firstUrl);
  }
  focused.focus();

  for (const imagePath of images.slice(1)) {
    createWindow(imagePath);
  }
}

app.whenReady().then(() => {
  loadSettings();

  const startupImages = pendingFilePaths.length > 0 ? pendingFilePaths : resolveStartupImages(process.argv);

  if (startupImages.length > 0) {
    if (appSettings.openFileInNewWindow) {
      openImagesInNewWindows(startupImages);
    } else {
      openImagesInWindows(startupImages);
    }
  } else {
    createWindow();
  }

  pendingFilePaths = [];

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('second-instance', (_event, argv) => {
  const imagePaths = resolveStartupImages(argv);

  if (imagePaths.length === 0) {
    if (app.isReady()) {
      createWindow();
    }
    return;
  }

  if (app.isReady()) {
    if (appSettings.openFileInNewWindow) {
      openImagesInNewWindows(imagePaths);
    } else {
      openImagesInWindows(imagePaths);
    }
  } else {
    pendingFilePaths.push(...imagePaths);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('open-file', (event, filePath) => {
  event.preventDefault();
  const normalized = normalizeCandidatePath(filePath);
  if (!normalized) return;
  pendingFilePaths.push(normalized);

  if (app.isReady()) {
    if (appSettings.openFileInNewWindow) {
      openImagesInNewWindows([normalized]);
      pendingFilePaths = [];
    } else {
      const windows = BrowserWindow.getAllWindows();
      if (windows.length === 0) {
        openImagesInWindows(pendingFilePaths);
        pendingFilePaths = [];
      } else {
        openImagesInWindows([normalized]);
      }
    }
  }
});

ipcMain.on('open-image-paths', (_event, filePaths) => {
  if (!Array.isArray(filePaths)) return;
  openImagesInNewWindows(filePaths);
});

ipcMain.on('open-settings-window', () => {
  createSettingsWindow();
});

ipcMain.handle('get-settings', () => {
  return { ...appSettings };
});

ipcMain.handle('set-open-file-in-new-window', (_event, value) => {
  appSettings.openFileInNewWindow = Boolean(value);
  saveSettings();
  return { ...appSettings };
});

ipcMain.handle('show-context-menu', async (event, state) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const isFullscreen = win ? win.isFullScreen() : false;
  const zoomPanelVisible = state?.zoomPanelVisible || false;

  const menu = Menu.buildFromTemplate([
    {
      label: 'ズームリセット',
      click: () => event.sender.send('context-action', 'reset')
    },
    {
      label: 'ウィンドウの中央に戻す',
      click: () => event.sender.send('context-action', 'center-image')
    },
    {
      label: zoomPanelVisible ? '拡大縮小バーを隠す' : '拡大縮小バーを表示',
      click: () => event.sender.send('context-action', 'toggle-zoom-bar')
    },
    {
      label: isFullscreen ? '全画面表示を終了' : '全画面表示',
      click: () => event.sender.send('context-action', 'toggle-fullscreen')
    },
    {
      type: 'separator'
    },
    {
      label: '画像を開く',
      click: async () => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (!win) return;

        const result = await dialog.showOpenDialog(win, {
          properties: ['openFile', 'multiSelections'],
          filters: [
            { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'bmp', 'gif', 'tif', 'tiff', 'ico', 'webp'] }
          ]
        });

        if (!result.canceled && result.filePaths.length > 0) {
          openImagesInWindows(result.filePaths);
        }
      }
    },
    {
      type: 'separator'
    },
    {
      label: '設定',
      click: () => createSettingsWindow()
    },
    {
      type: 'separator'
    },
    {
      label: '終了',
      click: () => app.quit()
    }
  ]);

  menu.popup({ window: win || undefined });
});

ipcMain.on('window-command', (event, command) => {
  const targetWindow = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  if (!targetWindow || targetWindow.isDestroyed()) return;

  switch (command) {
    case 'close':
      targetWindow.close();
      break;
    case 'toggle-maximize':
      if (targetWindow.isMaximized()) {
        targetWindow.unmaximize();
      } else {
        targetWindow.maximize();
      }
      break;
    case 'minimize':
      targetWindow.minimize();
      break;
    case 'toggle-fullscreen':
      targetWindow.setFullScreen(!targetWindow.isFullScreen());
      break;
    default:
      break;
  }
});

ipcMain.on('start-window-drag', (event, payload) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return;
  if (win.isMaximized()) return;

  const bounds = win.getBounds();
  windowDragState = {
    active: true,
    windowId: win.id,
    startMouseX: payload.screenX,
    startMouseY: payload.screenY,
    startWindowX: bounds.x,
    startWindowY: bounds.y
  };
});

ipcMain.on('update-window-drag', (_event, payload) => {
  if (!windowDragState.active || !windowDragState.windowId) return;

  const win = BrowserWindow.fromId(windowDragState.windowId);
  if (!win || win.isDestroyed() || win.isMaximized()) return;

  const dx = payload.screenX - windowDragState.startMouseX;
  const dy = payload.screenY - windowDragState.startMouseY;

  win.setPosition(
    Math.round(windowDragState.startWindowX + dx),
    Math.round(windowDragState.startWindowY + dy)
  );
});

ipcMain.on('end-window-drag', () => {
  windowDragState.active = false;
  windowDragState.windowId = null;
});
