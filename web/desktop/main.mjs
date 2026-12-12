import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, session } from 'electron';
import { join, resolve } from 'node:path';
import { createSyncServer } from '../server/sync-server.mjs';

const origin = 'http://127.0.0.1:4177';
let mainWindow;
let server;
let closing = false;
let serverClosed = false;

app.setName('VideoCollection');
app.setAppUserModelId('com.videocollection.calculator');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', event => {
    if (serverClosed) return;
    if (closing) { event.preventDefault(); return; }
    if (!server?.listening) return;
    event.preventDefault();
    closing = true;
    void server.closeCollector().then(() => server.close(() => {
      serverClosed = true;
      app.quit();
    }));
  });

  app.whenReady().then(async () => {
    ipcMain.on('theme:set', (event, preference) => {
      if (event.sender !== mainWindow?.webContents || event.senderFrame !== mainWindow.webContents.mainFrame
        || !['light', 'dark', 'system'].includes(preference)) return;
      nativeTheme.themeSource = preference;
      mainWindow.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#141a23' : '#eff3f8');
    });
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: '查看', submenu: [
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { role: 'resetZoom', label: '实际大小' },
      ] },
    ]));
    server = await createSyncServer({
      dataDir: process.env.VIDEO_COLLECTION_DATA_DIR
        ? resolve(process.env.VIDEO_COLLECTION_DATA_DIR) : join(app.getPath('userData'), 'sync-data'),
      distDir: join(app.getAppPath(), 'dist'),
    });
    await new Promise((resolveReady, reject) => {
      server.once('error', reject);
      server.listen(4177, '127.0.0.1', () => {
        server.removeListener('error', reject);
        resolveReady();
      });
    });

    const browserSession = session.defaultSession;
    browserSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    browserSession.setPermissionCheckHandler(() => false);
    browserSession.webRequest.onHeadersReceived({ urls: [`${origin}/*`] }, (details, callback) => {
      callback({ responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': ["default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'"],
      } });
    });

    mainWindow = new BrowserWindow({
      title: '视频条数计算', width: 1280, height: 850, minWidth: 850, minHeight: 600,
      backgroundColor: nativeTheme.shouldUseDarkColors ? '#141a23' : '#eff3f8', show: false, autoHideMenuBar: true,
      webPreferences: {
        nodeIntegration: false, contextIsolation: true, sandbox: true,
        preload: join(app.getAppPath(), 'desktop', 'preload.cjs'),
      },
    });
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    mainWindow.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown' || !(input.control || input.meta) || input.alt) return;
      if (!['+', '=', '-', '0'].includes(input.key)) return;
      event.preventDefault();
      const contents = mainWindow.webContents;
      const factor = contents.getZoomFactor();
      contents.setZoomFactor(input.key === '0' ? 1
        : Math.min(3, Math.max(0.5, factor * (input.key === '-' ? 1 / 1.2 : 1.2))));
    });
    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (new URL(url).origin !== origin) event.preventDefault();
    });
    mainWindow.once('ready-to-show', () => mainWindow.show());
    mainWindow.on('closed', () => { mainWindow = null; });
    await mainWindow.loadURL(origin);
  }).catch(error => {
    dialog.showErrorBox('无法启动视频条数计算', error.code === 'EADDRINUSE'
      ? '本地端口 4177 已被占用。请关闭正在运行的开发服务或其他计算程序，再重新打开。'
      : '本地同步服务启动失败。请检查用户数据目录的读写权限后重试。');
    app.quit();
  });
}
