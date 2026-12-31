/* While a window (dialog) is open, a swipe may scroll only something inside it, never the page behind. iPhone Safari does not always obey CSS for this. */
let x = 0, y = 0;
addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });

/* is there room to scroll this element the way the finger is going? */
function canMove(el, dx, dy) {
  const s = getComputedStyle(el), up = Math.abs(dy) >= Math.abs(dx);
  if (!/auto|scroll/.test(up ? s.overflowY : s.overflowX)) return false;
  const at = up ? el.scrollTop : el.scrollLeft, max = up ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;
  return (up ? dy : dx) > 0 ? at > 0 : at < max - 1;
}

addEventListener('touchmove', e => {
  if (!e.cancelable || e.touches.length > 1 || window.visualViewport?.scale > 1.01 || !document.querySelector('dialog[open]')) return;
  const dx = e.touches[0].clientX - x, dy = e.touches[0].clientY - y;
  x += dx;
  y += dy;
  let el = e.target instanceof Element ? e.target : e.target.parentElement;
  /* moving the cursor in a box that is being typed in */
  if (el === document.activeElement && el.matches('input, textarea') && Math.abs(dx) > Math.abs(dy)) return;
  for (; el && el !== document.body; el = el.parentElement) {
    if (canMove(el, dx, dy)) return;
    if (el.tagName === 'DIALOG') break;
  }
  e.preventDefault();
}, { passive: false });
