/* the theme choice, kept on this device. A plain script in the head, so the page does not flash the wrong colours. */
(() => {
  const KEY = 'mft.theme', MEDIA = { auto: '(prefers-color-scheme: dark)', light: 'not all', dark: 'all' };
  let now = 'light';
  try { const v = localStorage.getItem(KEY); if (MEDIA[v]) now = v; } catch (e) {}
  const device = matchMedia(MEDIA.auto);
  const apply = () => {
    document.querySelector('link[href="css/dark.css"]').media = MEDIA[now];
    /* the window title bar and the phone's status bar */
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.content = now === 'dark' || (now === 'auto' && device.matches) ? '#121212' : '#A53410';
  };
  device.addEventListener?.('change', apply);
  window.theme = {
    get: () => now,
    set: v => { now = v; apply(); try { localStorage.setItem(KEY, v); } catch (e) {} }
  };
  apply();
})();
