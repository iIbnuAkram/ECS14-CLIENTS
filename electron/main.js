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
    frame: false, show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') }
  });
  win.once('ready-to-show', () => win.show());
  win.on('maximize', () => win.webContents.send('ecs:max', true));
  win.on('unmaximize', () => win.webContents.send('ecs:max', false));
  for (const [ev, v] of [['enter-full-screen', true], ['leave-full-screen', false], ['enter-html-full-screen', true], ['leave-html-full-screen', false]])
    win.on(ev, () => win.webContents.send('ecs:fs', win.isFullScreen() || v && ev.includes('html')));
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
// window buttons come from the page (preload.js); only our own pages may drive them
const trusted = (e) => { try { const u = new URL(e.senderFrame.url); return u.hostname === HOST || u.protocol === 'data:'; } catch { return false; } };
ipcMain.on('ecs:win', (e, a) => {
  if (!trusted(e)) return;
  const w = BrowserWindow.fromWebContents(e.sender); if (!w) return;
  if (a === 'min') w.minimize();
  else if (a === 'max') { if (w.isMaximized()) w.unmaximize(); else w.maximize(); }
  else if (a === 'close') w.close();
});
ipcMain.handle('ecs:fsq', (e) => { const w = BrowserWindow.fromWebContents(e.sender); return !!(w && w.isFullScreen()); });
ipcMain.handle('ecs:maxed', (e) => { const w = BrowserWindow.fromWebContents(e.sender); return !!(w && w.isMaximized()); });
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
