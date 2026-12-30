/* "Save as an app": the browser's own install box where it has one, short steps everywhere else */
const at = path => new URL('../' + path, import.meta.url).href;
const ua = navigator.userAgent;
const apple = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/* remember on this device that this link was saved, so the button also goes in the browser */
const KEY = 'mft.app:' + location.pathname + location.search;
const remember = on => { try { on ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch (e) {} };
export const installed = () => { try { return standalone || !!localStorage.getItem(KEY); } catch (e) { return standalone; } };
if (standalone) remember(true);
let offer = null;   /* Chrome and Edge hand us their install box here */

/* The saved app must reopen this same link: a tree opens only with its ?k= or ?t= part.
   So the manifest is made here, for Chrome and Edge only. Without one, Safari saves the address on screen. */
if ('onbeforeinstallprompt' in window) {
  const start = location.href.split('#')[0];
  const icon = (size, purpose) => ({ src: at(`icons/icon-${size}.png`), sizes: `${size}x${size}`, type: 'image/png', purpose });
  const link = document.createElement('link');
  link.rel = 'manifest';
  link.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify({
    id: start, start_url: start, scope: at(''), name: 'Chinar Family Tree', short_name: 'Family Tree',
    display: 'standalone', background_color: '#F8EFE8', theme_color: '#A53410',
    icons: [icon(192, 'any'), icon(512, 'any'), icon(512, 'maskable')]
  }));
  document.head.appendChild(link);
}

/* iPhone saves the person page you were on. Open the saved app on the home person instead. */
if (navigator.standalone === true && location.hash) {
  try {
    if (!sessionStorage.getItem('mft.opened')) history.replaceState(null, '', location.pathname + location.search);
    sessionStorage.setItem('mft.opened', '1');
  } catch (e) {}
}

const buttons = () => document.querySelectorAll('[data-install]');
const showButtons = () => buttons().forEach(b => { b.hidden = installed(); });
/* Chrome and Edge offer to install only when the app is not there, so this also covers a removed app */
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; remember(false); showButtons(); });
addEventListener('appinstalled', () => { offer = null; remember(true); showButtons(); });

function steps() {
  if (apple) return ['Tap the Share button (a square with an arrow pointing up). You may need to tap “⋯” first.',
    'Scroll down and tap “Add to Home Screen”.', 'Tap “Add”.'];
  if (/Android/.test(ua)) return ['Open the browser menu (⋮).', 'Tap “Add to Home screen” or “Install app”.', 'Tap “Install” or “Add”.'];
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua)) return ['Open the “File” menu at the top of the screen.', 'Click “Add to Dock”.', 'Click “Add”.'];
  if (/Firefox/.test(ua)) return ['Firefox may not be able to save this as an app. Open this same link in Chrome or Edge.', 'Then choose “Save as an app” again.'];
  return ['Click the install icon at the right end of the address bar.', 'No icon? In Chrome, open ⋮, then “Cast, save and share”, then “Install page as app”. In Edge, open “…”, then “Apps”, then “Install this site as an app”.',
    'If it is already installed, open it from your desktop or Start menu.'];
}

export async function saveApp() {
  if (offer) {
    const box = offer;
    offer = null;   /* a browser's install box can be used once */
    box.prompt();
    return;
  }
  let d = document.getElementById('installDlg');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'installDlg';
    d.setAttribute('aria-labelledby', 'inTitle');
    d.innerHTML = `<div class="dhead"><h2 id="inTitle">Save as an app</h2><button class="dclose" type="button" aria-label="Close">×</button></div>
      <div class="dbody"><ol>${steps().map(s => `<li>${s}</li>`).join('')}</ol>
      <p><small>Opened this from inside WhatsApp or Facebook? First open it in ${apple ? 'Safari' : 'your browser'}.</small></p></div>`;
    d.querySelector('.dclose').onclick = () => d.close();
    document.body.appendChild(d);
  }
  d.showModal();
}

buttons().forEach(b => { b.onclick = saveApp; });
showButtons();
