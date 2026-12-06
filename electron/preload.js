// ECS:14 desktop — frameless window: puts min / max / close into the site's own navbar.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ecs14Desktop', { frameless: true });

const SVG = {
  min: '<svg viewBox="0 0 10 10"><path d="M0 5.5h10"/></svg>',
  max: '<svg viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9"/></svg>',
  res: '<svg viewBox="0 0 10 10"><rect x=".5" y="2.5" width="7" height="7"/><path d="M2.5 2.5v-2h7v7h-2"/></svg>',
  x: '<svg viewBox="0 0 10 10"><path d="M0 0l10 10M10 0L0 10"/></svg>'
};

const CSS = `
html.ecs-desktop{--wch:40px}
html.ecs-s{--wch:30px}
html.ecs-bar{--wch:32px;padding-top:32px;box-sizing:border-box}
html.ecs-game{--wch:30px}
#ecs-wc{position:fixed;top:0;right:0;height:var(--wch);display:flex;z-index:2147483647;-webkit-app-region:no-drag;user-select:none;-webkit-user-select:none}
#ecs-wc button{all:unset;box-sizing:border-box;width:46px;height:100%;display:grid;place-items:center;color:#fff;cursor:default;-webkit-app-region:no-drag}
#ecs-wc button:hover{background:rgba(255,255,255,.18)}
#ecs-wc button.x:hover{background:#e81123}
#ecs-wc button.x:active{background:#f1707a}
#ecs-wc svg{width:10px;height:10px;fill:none;stroke:currentColor;stroke-width:1;shape-rendering:crispEdges;pointer-events:none}
html.ecs-game #ecs-wc{background:rgba(0,0,0,.55);opacity:0;transition:opacity .15s}
html.ecs-game #ecs-wc:hover{opacity:1}
/* navbar = title bar (drag), interactive parts stay clickable */
html.ecs-h .header-2014{-webkit-app-region:drag;padding-right:138px;box-sizing:border-box}
html.ecs-h .header-2014 a,html.ecs-h .header-2014 input,html.ecs-h .header-2014 .logo,html.ecs-h .header-2014 .header-links>div,html.ecs-h .header-2014 .right>div,html.ecs-h .header-2014 .flyout-container{-webkit-app-region:no-drag}
html.ecs-h .header-2014 .search{width:clamp(120px,calc(100vw - 1000px),300px)}
#ecs-drag{position:fixed;left:0;top:0;right:0;height:30px;z-index:10000;-webkit-app-region:drag;background:transparent;user-select:none;-webkit-user-select:none}
html.ecs-desktop .download-now,html.ecs-desktop #download-now-button{display:none!important}
html.ecs-s .site-header{-webkit-app-region:drag;padding-right:138px;box-sizing:border-box}
html.ecs-s .site-header a,html.ecs-s .site-header input,html.ecs-s .site-header iframe,html.ecs-s #header-login-container,html.ecs-s #iFrameLogin{-webkit-app-region:no-drag}
#ecs-bar{position:fixed;left:0;top:0;right:0;height:32px;background:#2D528F;-webkit-app-region:drag;z-index:2147483646;display:flex;align-items:center;padding-left:14px;color:#fff;font:600 13px 'Segoe UI',Arial,sans-serif;user-select:none;-webkit-user-select:none}
/* full screen: all window chrome (buttons, title bar, drag strip) goes away; the site's own navbar stays */
html.ecs-fs #ecs-wc,html.ecs-fs #ecs-bar,html.ecs-fs #ecs-drag{display:none!important}
html.ecs-fs.ecs-bar{padding-top:0}
html.ecs-fs .header-2014,html.ecs-fs .site-header{-webkit-app-region:no-drag;padding-right:0}
`;

function boot() {
  const root = document.documentElement;
  if (!root || document.getElementById('ecs-wc')) return;
  const hasH = !!document.querySelector('.header-2014');
  const hasS = !!document.querySelector('.site-header');
  const isGame = /\/game(\.html)?\/?$/i.test(location.pathname); // Cloudflare serves /game.html as /game
  root.classList.add('ecs-desktop', hasH ? 'ecs-h' : hasS ? 'ecs-s' : isGame ? 'ecs-game' : 'ecs-bar');

  const st = document.createElement('style'); st.id = 'ecs-wc-css'; st.textContent = CSS;
  (document.head || root).appendChild(st);

  if (hasS && !hasH) { // login / sign up: draggable strip behind the window buttons
    const d = document.createElement('div'); d.id = 'ecs-drag';
    document.body.insertBefore(d, document.body.firstChild);
  }
  if (!hasH && !hasS && !isGame) {
    const bar = document.createElement('div'); bar.id = 'ecs-bar'; bar.textContent = 'ECS:14';
    document.body.appendChild(bar);
  }

  const wc = document.createElement('div'); wc.id = 'ecs-wc';
  const mk = (cls, label, act, svg) => {
    const b = document.createElement('button'); b.className = cls; b.title = label; b.setAttribute('aria-label', label);
    b.innerHTML = svg; b.addEventListener('click', () => ipcRenderer.send('ecs:win', act)); return b;
  };
  const bMin = mk('n', 'Minimize', 'min', SVG.min);
  const bMax = mk('m', 'Maximize', 'max', SVG.max);
  const bX = mk('x', 'Close', 'close', SVG.x);
  wc.append(bMin, bMax, bX);
  document.body.appendChild(wc);

  const setMax = (m) => { bMax.innerHTML = m ? SVG.res : SVG.max; bMax.title = m ? 'Restore Down' : 'Maximize'; };
  ipcRenderer.on('ecs:max', (_e, m) => setMax(!!m));
  ipcRenderer.invoke('ecs:maxed').then(setMax).catch(() => {});

  let ipcFs = false;
  const syncFs = () => root.classList.toggle('ecs-fs', ipcFs || !!document.fullscreenElement);
  ipcRenderer.on('ecs:fs', (_e, f) => { ipcFs = !!f; syncFs(); });
  document.addEventListener('fullscreenchange', syncFs);
  ipcRenderer.invoke('ecs:fsq').then((f) => { ipcFs = !!f; syncFs(); }).catch(() => {});
}

if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
else boot();
