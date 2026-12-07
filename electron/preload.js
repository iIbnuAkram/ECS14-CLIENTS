// ECS:14 desktop — the window buttons are the native Windows ones (titleBarOverlay, set up in main.js).
// This file only tells the site it runs inside the client, adds the title bar on pages that have no navbar
// of their own, and removes all window chrome in full screen.
const { contextBridge, ipcRenderer, webFrame } = require('electron');

contextBridge.exposeInMainWorld('ecs14Desktop', { frameless: true });

const CSS = `
html.ecs-bar{padding-top:40px;box-sizing:border-box}
/* navbar = title bar (drag), interactive parts stay clickable. 138px = width of the native window buttons */
html.ecs-h .header-2014{-webkit-app-region:drag;padding-right:138px;box-sizing:border-box}
html.ecs-h .header-2014 a,html.ecs-h .header-2014 input,html.ecs-h .header-2014 .logo,html.ecs-h .header-2014 .header-links>div,html.ecs-h .header-2014 .right>div,html.ecs-h .header-2014 .flyout-container{-webkit-app-region:no-drag}
html.ecs-h .header-2014 .search{width:clamp(120px,calc(100vw - 1000px),300px)}
#ecs-drag{position:fixed;left:0;top:0;right:0;height:40px;z-index:10000;-webkit-app-region:drag;background:transparent;user-select:none;-webkit-user-select:none}
html.ecs-desktop .download-now,html.ecs-desktop #download-now-button{display:none!important}
html.ecs-s .site-header{-webkit-app-region:drag;padding-right:138px;box-sizing:border-box}
html.ecs-s .site-header a,html.ecs-s .site-header input,html.ecs-s .site-header iframe,html.ecs-s #header-login-container,html.ecs-s #iFrameLogin{-webkit-app-region:no-drag}
/* title bar for pages without a navbar (game): same height and logo as the website navbar */
#ecs-bar{position:fixed;left:0;top:0;right:0;height:40px;background:#2D528F;-webkit-app-region:drag;z-index:2147483646;display:flex;align-items:center;padding-right:138px;box-sizing:border-box;user-select:none;-webkit-user-select:none}
#ecs-bar i{display:block;width:130px;height:30px;margin:0 10px 0 17px;background:url("/branding/logo.png") no-repeat left center;background-size:contain}
/* game: the title bar is always visible and the page lives below it (the page is shorter by 40px, see the innerHeight patch below) */
html.ecs-game:not(.ecs-fs) body{position:fixed;top:40px;left:0;right:0;bottom:0;height:auto;overflow:hidden;transform:translateZ(0)}
/* full screen: no title bar, no window buttons; the site's own navbar stays */
html.ecs-fs #ecs-bar,html.ecs-fs #ecs-drag{display:none!important}
html.ecs-fs.ecs-bar{padding-top:0}
html.ecs-fs .header-2014,html.ecs-fs .site-header{-webkit-app-region:no-drag;padding-right:0}
`;

// game.html sizes its 3D view and UI from innerHeight. The title bar takes 40px, so on /game (outside full screen)
// innerHeight reports 40px less and the page body sits below the bar: nothing is cut off at the bottom.
if (/\/game(\.html)?\/?$/i.test(location.pathname)) {
  webFrame.executeJavaScript(`(function () {
    var o = null, p = window;
    while (p && !(o = Object.getOwnPropertyDescriptor(p, 'innerHeight'))) p = Object.getPrototypeOf(p);
    if (!o || !o.get) return;
    Object.defineProperty(window, 'innerHeight', { configurable: true, enumerable: true, get: function () {
      var d = document.documentElement, fs = !!document.fullscreenElement || !!(d && d.classList.contains('ecs-fs'));
      return o.get.call(window) - (fs ? 0 : 40);
    } });
  })();`).catch(() => {});
}

function hex(c) {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || '');
  return m ? '#' + [m[1], m[2], m[3]].map((n) => (+n).toString(16).padStart(2, '0')).join('') : '#2d528f';
}

function boot() {
  const root = document.documentElement;
  if (!root || document.getElementById('ecs-wc-css')) return;
  const header = document.querySelector('.header-2014');
  const siteHeader = document.querySelector('.site-header');
  const hasH = !!header, hasS = !!siteHeader;
  const isGame = /\/game(\.html)?\/?$/i.test(location.pathname); // Cloudflare serves /game.html as /game
  root.classList.add('ecs-desktop', hasH ? 'ecs-h' : hasS ? 'ecs-s' : isGame ? 'ecs-game' : 'ecs-bar');

  const st = document.createElement('style'); st.id = 'ecs-wc-css'; st.textContent = CSS;
  (document.head || root).appendChild(st);

  if (hasS && !hasH) { // login / sign up: draggable strip behind the window buttons
    const d = document.createElement('div'); d.id = 'ecs-drag';
    document.body.insertBefore(d, document.body.firstChild);
  }
  if (!hasH && !hasS) {
    const bar = document.createElement('div'); bar.id = 'ecs-bar'; bar.appendChild(document.createElement('i'));
    root.appendChild(bar); // on <html>, so the game body's own offset does not move it
  }

  // native window buttons take the colour of whatever sits behind them
  const behind = header || siteHeader;
  const color = behind ? hex(getComputedStyle(behind).backgroundColor) : '#2d528f';
  const tb = (h) => ipcRenderer.send('ecs:tb', { color, height: h });
  tb(40);

  let ipcFs = false;
  const syncFs = () => {
    const was = root.classList.contains('ecs-fs');
    // window events from main.js can be missed, so also look at the real size: a full screen window is as big as the screen
    const full = ipcFs || !!document.fullscreenElement || (outerWidth >= screen.width - 1 && outerHeight >= screen.height - 1);
    root.classList.toggle('ecs-fs', full);
    if (isGame && was !== root.classList.contains('ecs-fs')) window.dispatchEvent(new Event('resize')); // game re-measures: 40px shorter outside full screen
  };
  ipcRenderer.on('ecs:fs', (_e, f) => { ipcFs = !!f; syncFs(); });
  document.addEventListener('fullscreenchange', syncFs);
  window.addEventListener('resize', syncFs);
  ipcRenderer.invoke('ecs:fsq').then((f) => { ipcFs = !!f; syncFs(); }).catch(() => {});
}

if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
else boot();
