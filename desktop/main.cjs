'use strict';

const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, Menu, shell } = require('electron');

const PREFERRED_PORT = 18765;
let gameServer = null;
let mainWindow = null;

const DEFAULT_OTA_BASE_URL = 'https://teapaofan087-dotcom.github.io/apocalypse-dungeon';

async function bootEmbeddedServer() {
  const serverModPath = path.join(__dirname, '..', 'server.mjs');
  const mod = await import(pathToFileURL(serverModPath).href);
  const wwwDir = path.join(__dirname, '..', 'www');
  const ota = {
    enabled: true,
    platform: 'desktop',
    dataDir: path.join(app.getPath('userData'), 'hot-update'),
    remoteBaseUrl: process.env.XLY_OTA_URL || DEFAULT_OTA_BASE_URL,
    bundledDir: wwwDir
  };

  try {
    return await mod.startGameServer({ rootDir: wwwDir, port: PREFERRED_PORT, host: '0.0.0.0', ota });
  } catch (err) {
    if (err && (err.code === 'EADDRINUSE' || err.code === 'EACCES')) {
      return await mod.startGameServer({ rootDir: wwwDir, port: 0, host: '127.0.0.1', ota });
    }
    throw err;
  }
}

async function createMainWindow() {
  const started = await bootEmbeddedServer();
  gameServer = started.server;

  const iconPath = path.join(__dirname, '..', 'assets', 'icon.ico');
  const win = new BrowserWindow({
    width: 1320,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    title: '末世地牢 · Apocalypse Dungeon',
    backgroundColor: '#06070c',
    icon: iconPath,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });

  Menu.setApplicationMenu(null);

  win.once('ready-to-show', () => {
    win.show();
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });

  const targetUrl = `http://127.0.0.1:${started.port}/?desktop=1`;
  await win.loadURL(targetUrl);

  win.on('closed', () => {
    mainWindow = null;
  });

  mainWindow = win;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(createMainWindow).catch((err) => {
    console.error('Failed to launch Apocalypse Dungeon desktop app:', err);
    app.quit();
  });

  app.on('window-all-closed', () => {
    if (gameServer) {
      try { gameServer.close(); } catch {}
      gameServer = null;
    }
    app.quit();
  });
}
