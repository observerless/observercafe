// ============================================================================
// observerCAFE 데스크톱(Electron) 메인 프로세스 — 2026-12-30
// ----------------------------------------------------------------------------
// GitHub Pages 에 배포된 웹앱(https://observerless.github.io/observercafe/)을
// 주소창 없는 독립 창(1280×860 · 최소 420×600 · 크림 배경 #f6efe4)으로 띄웁니다.
// Windows(.exe NSIS) · macOS(.dmg) 설치파일은 GitHub Actions `desktop-build.yml` 에서 빌드합니다.
// ============================================================================
'use strict';

const { app, BrowserWindow, Menu, session, shell } = require('electron');

const APP_URL = 'https://observerless.github.io/observercafe/';
const APP_ORIGIN = 'https://observerless.github.io';
const APP_ID = 'com.observercafe.app';

if (process.platform === 'win32') {
  try { app.setAppUserModelId(APP_ID); } catch (err) {}
}
if (process.platform === 'win32' || process.platform === 'linux') {
  // Web Audio(사운드룸 · 카페 BGM)가 첫 클릭 전에도 부드럽게 준비되도록
  try { app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); } catch (err) {}
}

let mainWindow = null;

function isAppUrl(raw) {
  try {
    const u = new URL(raw);
    return u.origin === APP_ORIGIN && u.pathname.indexOf('/observercafe') === 0;
  } catch (err) {
    return false;
  }
}

function openExternal(raw) {
  try {
    if (/^https?:\/\//i.test(raw) || /^mailto:/i.test(raw)) shell.openExternal(raw);
  } catch (err) {}
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [];
  if (isMac) template.push({ role: 'appMenu' });
  template.push({
    label: '편집',
    submenu: [
      { role: 'undo', label: '실행 취소' },
      { role: 'redo', label: '다시 실행' },
      { type: 'separator' },
      { role: 'cut', label: '오려 두기' },
      { role: 'copy', label: '복사하기' },
      { role: 'paste', label: '붙여넣기' },
      { role: 'selectAll', label: '모두 선택' }
    ]
  });
  template.push({
    label: '보기',
    submenu: [
      { role: 'reload', label: '새로 고침' },
      { role: 'forceReload', label: '강력 새로 고침' },
      { type: 'separator' },
      { role: 'resetZoom', label: '실제 크기' },
      { role: 'zoomIn', label: '크게' },
      { role: 'zoomOut', label: '작게' },
      { type: 'separator' },
      { role: 'togglefullscreen', label: '전체 화면' }
    ]
  });
  template.push({
    label: '창',
    submenu: [
      { role: 'minimize', label: '최소화' },
      { role: 'close', label: '닫기' }
    ]
  });
  try { Menu.setApplicationMenu(Menu.buildFromTemplate(template)); } catch (err) {}
}

function setupPermissions() {
  try {
    const ses = session.defaultSession;
    const ALLOWED = new Set([
      'notifications',      // OS 알림(친구 입장·뽀모도로 종료 등)
      'media',              // 마이크(같은 자리 음성 대화)
      'fullscreen',
      'clipboard-read',
      'clipboard-sanitized-write'
    ]);
    ses.setPermissionRequestHandler((webContents, permission, callback, details) => {
      const url = (details && details.requestingUrl) || (webContents && webContents.getURL ? webContents.getURL() : '');
      if (!isAppUrl(url)) { callback(false); return; }
      callback(ALLOWED.has(permission));
    });
    ses.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
      const url = requestingOrigin || (webContents && webContents.getURL ? webContents.getURL() : '');
      if (!isAppUrl(url)) return false;
      return ALLOWED.has(permission);
    });
  } catch (err) {}
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 420,
    minHeight: 600,
    backgroundColor: '#f6efe4',
    title: 'observerCAFE',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });

  mainWindow.once('ready-to-show', () => {
    try { mainWindow.show(); } catch (err) {}
  });

  // 외부 링크는 기본 브라우저로 (앱 안에서는 observercafe 페이지만 엽니다)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url)) return { action: 'allow' };
    openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (isAppUrl(url)) return;
    event.preventDefault();
    openExternal(url);
  });

  mainWindow.on('closed', () => { mainWindow = null; });

  mainWindow.loadURL(APP_URL).catch(() => {});
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    buildMenu();
    setupPermissions();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
