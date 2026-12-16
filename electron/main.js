import { app, BrowserWindow, globalShortcut, ipcMain, Menu, net, screen, session, shell } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { startCrossTuneServer } from '../server/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow = null;
let serverInstance = null;
let serverPort = 0;

// Single-instance lock — bring existing window to front (or recreate if closed) if user launches CrossTune again
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    } else if (serverPort) {
      createMainWindow(serverPort);
    }
  });
}

// Smooth autoplay inside the desktop music player
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

function createMainWindow(port) {
  Menu.setApplicationMenu(null);

  const iconPath = path.join(__dirname, 'icon.ico');

  // Use pure frameless window (frame: false) to eliminate Windows 11 DWM titleBarOverlay 16px fullscreen right-edge gutter!
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 380,
    minHeight: 540,
    show: true,
    frame: false,
    title: 'CrossTune',
    icon: iconPath,
    backgroundColor: '#141415',
    autoHideMenuBar: true,
    fullscreenable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  mainWindow.show();
  mainWindow.focus();
  mainWindow.loadURL(`http://127.0.0.1:${port}`);

  mainWindow.on('enter-full-screen', () => {
    if (mainWindow) {
      const display = screen.getDisplayMatching(mainWindow.getBounds());
      mainWindow.setBounds(display.bounds);
      mainWindow.webContents.send('crosstune:fullscreen-changed', true);
    }
  });

  mainWindow.on('leave-full-screen', () => {
    mainWindow?.webContents.send('crosstune:fullscreen-changed', false);
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Prevent unexpected top-level navigation outside local CrossTune origin
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const allowedPrefix = `http://127.0.0.1:${port}`;
    if (!String(targetUrl || '').startsWith(allowedPrefix)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(targetUrl)) shell.openExternal(targetUrl);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('crosstune:set-fullscreen', (_event, flag) => {
  if (!mainWindow) return false;
  const target = Boolean(flag);
  mainWindow.setFullScreen(target);
  if (target) {
    const display = screen.getDisplayMatching(mainWindow.getBounds());
    mainWindow.setBounds(display.bounds);
  }
  return mainWindow.isFullScreen();
});

ipcMain.handle('crosstune:window-control', (_event, action) => {
  if (!mainWindow) return;
  if (action === 'minimize') {
    mainWindow.minimize();
  } else if (action === 'maximize') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  } else if (action === 'close') {
    mainWindow.close();
  }
});

ipcMain.handle('crosstune:open-external', (_event, targetUrl) => {
  if (typeof targetUrl === 'string' && /^https?:\/\//i.test(targetUrl)) {
    shell.openExternal(targetUrl);
    return true;
  }
  return false;
});

app.whenReady().then(async () => {
  if (net && typeof net.fetch === 'function') {
    globalThis.fetch = (input, init) => net.fetch(input, init);
  }

  // Ensure YouTube IFrame embeds inside Desktop Electron (http://127.0.0.1) always send a clean HTTPS Referer
  // so YouTube never triggers Error 153 ("Video player configuration error") on any customer PC!
  try {
    session.defaultSession.webRequest.onBeforeSendHeaders(
      {
        urls: [
          'https://www.youtube.com/embed/*',
          'https://www.youtube-nocookie.com/embed/*',
          'https://www.youtube.com/youtubei/*',
        ],
      },
      (details, callback) => {
        const headers = { ...details.requestHeaders };
        if (!headers.Referer || headers.Referer.startsWith('http://127.0.0.1') || headers.Referer.startsWith('file://')) {
          headers.Referer = 'https://crosstune.vercel.app/';
        }
        callback({ requestHeaders: headers });
      }
    );
  } catch (_e) {}

  try {
    const appDownloadDir = app.isPackaged
      ? path.join(path.dirname(process.execPath), 'download')
      : path.join(__dirname, '..', 'download');

    const { server, port } = await startCrossTuneServer({
      port: 0,
      dataDir: app.getPath('userData'),
      downloadDir: appDownloadDir,
    });
    serverInstance = server;
    serverPort = port;
    createMainWindow(port);

    // Global hardware media keys (AirPods Pro, Bluetooth headsets, keyboard media keys — works even when minimized!)
    const bindMediaKey = (accelerator, action) => {
      try {
        globalShortcut.register(accelerator, () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('crosstune:media-key', action);
          }
        });
      } catch (_e) {}
    };
    bindMediaKey('MediaPlayPause', 'playpause');
    bindMediaKey('MediaNextTrack', 'next');
    bindMediaKey('MediaPreviousTrack', 'prev');
    bindMediaKey('MediaStop', 'stop');
  } catch (err) {
    console.error('Failed to initialize CrossTune Desktop engine:', err);
    app.quit();
  }
});

app.on('will-quit', () => {
  try {
    globalShortcut.unregisterAll();
  } catch (_e) {}
});

app.on('window-all-closed', () => {
  if (serverInstance) {
    try {
      serverInstance.closeAllConnections?.();
      serverInstance.close();
    } catch (_e) {}
  }
  app.quit();
  setTimeout(() => process.exit(0), 250);
});
