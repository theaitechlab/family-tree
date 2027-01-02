/* the theme choice, kept on this device. A plain script in the head, so the page does not flash the wrong colours. */
(() => {
  const KEY = 'mft.theme', MEDIA = { auto: '(prefers-color-scheme: dark)', light: 'not all', dark: 'all', dal: 'not all', saffron: 'not all' };
  const BARS = { dal: '#0B4F57', saffron: '#4B1D59' };
  let now = 'light';
  try { const v = localStorage.getItem(KEY); if (MEDIA[v]) now = v; } catch (e) {}
  const device = matchMedia(MEDIA.auto);
  const apply = () => {
    document.querySelector('link[href="css/dark.css"]').media = MEDIA[now];
    if (BARS[now]) document.documentElement.dataset.theme = now;
    else delete document.documentElement.dataset.theme;
    /* the window title bar and the phone's status bar */
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.content = now === 'dark' || (now === 'auto' && device.matches) ? '#121212' : BARS[now] || '#A53410';
  };
  device.addEventListener?.('change', apply);
  window.theme = {
    get: () => now,
    set: v => { now = v; apply(); try { localStorage.setItem(KEY, v); } catch (e) {} }
  };
  apply();
})();
