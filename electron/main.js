const { app, BrowserWindow, Menu, shell, ipcMain } = require('electron');
const path = require('path');

const SITE = 'https://ecs14.de5.net/';
const HOST = new URL(SITE).hostname;

if (!app.requestSingleInstanceLock()) app.quit();

let win;
function create() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 1100, minHeight: 600,
    title: 'ECS:14', backgroundColor: '#ffffff', autoHideMenuBar: true,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#2d528f', symbolColor: '#ffffff', height: 40 }, // native Windows buttons
    show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') }
  });
  win.once('ready-to-show', () => win.show());
  for (const [ev, v] of [['enter-full-screen', true], ['leave-full-screen', false], ['enter-html-full-screen', true], ['leave-html-full-screen', false]])
    win.on(ev, () => win.webContents.send('ecs:fs', ev === 'leave-full-screen' ? false : v || win.isFullScreen())); // do not rely on isFullScreen() during the event itself
  Menu.setApplicationMenu(null);
  win.webContents.setUserAgent(win.webContents.getUserAgent() + ' ECS14Desktop/' + app.getVersion());
  // the download page makes no sense inside the desktop client -> bounce to /home
  const isDownload = (u) => { try { const p = new URL(u); return p.hostname === HOST && /^\/download(\.html)?\/?$/i.test(p.pathname); } catch { return false; } };
  win.webContents.session.webRequest.onBeforeRequest({ urls: ['*://' + HOST + '/*'] }, (d, cb) =>
    cb(d.resourceType === 'mainFrame' && isDownload(d.url) ? { redirectURL: SITE + 'home.html' } : {}));
  win.loadURL(SITE);
  const external = (u) => { try { return new URL(u).hostname !== HOST && !new URL(u).hostname.endsWith('.' + HOST); } catch { return true; } };
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (external(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (isDownload(url)) { e.preventDefault(); win.loadURL(SITE + 'home.html'); return; } if (external(url)) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.on('did-fail-load', (_e, code, desc, url, isMain) => {
    if (isMain && code !== -3) win.loadURL('data:text/html,' + encodeURIComponent(
      '<body style="font-family:sans-serif;text-align:center;padding-top:20vh"><h2>Cannot reach ECS:14</h2><p>' + desc + '</p><p>Press F5 to retry.</p></body>'));
  });
  win.webContents.on('before-input-event', (_e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F5') win.loadURL(SITE);
    else if (i.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
}
// pages may only tweak the colour behind the native window buttons
const trusted = (e) => { try { const u = new URL(e.senderFrame.url); return u.hostname === HOST || u.protocol === 'data:'; } catch { return false; } };
ipcMain.on('ecs:tb', (e, o) => {
  if (!trusted(e) || process.platform === 'darwin') return;
  const w = BrowserWindow.fromWebContents(e.sender); if (!w) return;
  const color = o && /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#2d528f';
  const height = o && Number.isInteger(o.height) ? Math.max(1, Math.min(40, o.height)) : 40;
  try { w.setTitleBarOverlay({ color, symbolColor: '#ffffff', height }); } catch {}
});
ipcMain.handle('ecs:fsq', (e) => { const w = BrowserWindow.fromWebContents(e.sender); return !!(w && w.isFullScreen()); });
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
