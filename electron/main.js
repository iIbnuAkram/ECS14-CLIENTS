const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

const SITE = 'https://ecs14.de5.net/';
const HOST = new URL(SITE).hostname;

if (!app.requestSingleInstanceLock()) app.quit();

let win;
function create() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 800, minHeight: 600,
    title: 'ECS:14', backgroundColor: '#ffffff', autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  Menu.setApplicationMenu(null);
  win.loadURL(SITE);
  const external = (u) => { try { return new URL(u).hostname !== HOST && !new URL(u).hostname.endsWith('.' + HOST); } catch { return true; } };
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (external(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (external(url)) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.on('did-fail-load', (_e, code, desc, url, isMain) => {
    if (isMain && code !== -3) win.loadURL('data:text/html,' + encodeURIComponent(
      '<body style="font-family:sans-serif;text-align:center;padding-top:20vh"><h2>Cannot reach ECS:14</h2><p>' + desc + '</p><p>Press F5 to retry.</p></body>'));
  });
  win.webContents.on('before-input-event', (_e, i) => { if (i.key === 'F5' && i.type === 'keyDown') win.loadURL(SITE); });
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
