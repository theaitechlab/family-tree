/* the "Guest link" box, for the owner and admins */
import { api } from './api.js';
import { openSend } from './send.js';

export async function openGuest({ toast }) {
  const d = document.getElementById('editor');
  d.innerHTML = `<div class="dhead"><h2 id="edTitle">Guest link</h2><button class="dclose" type="button" data-g="close" aria-label="Close">×</button></div><div class="dbody">
    <p><b>For someone who only wants a look.</b> They can view the tree for a short time. They get no Share button. Years are hidden. Bios are shown.</p>
    <p id="gState" role="status">Loading…</p>
    <p><label>A new link works for <select id="gDays"><option value="1">1 day</option><option value="7" selected>7 days</option><option value="30">30 days</option></select></label></p>
    <p><button class="btn wa" type="button" data-g="share" hidden>Share</button>
    <button class="btn ghost" type="button" data-g="new" hidden>Make link</button>
    <button class="btn danger" type="button" data-g="off" hidden>Turn off link</button></p></div>`;
  const body = d.querySelector('.dbody'), $ = s => body.querySelector(s);
  let link = null;
  const show = l => {
    link = l;
    for (const k of ['share', 'off']) $(`[data-g=${k}]`).hidden = !l;
    $('[data-g=new]').hidden = false;
    $('[data-g=new]').textContent = l ? 'Make new link' : 'Make link';
    $('#gState').textContent = l ? 'Works until ' + new Date(l.exp).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) + '.' : 'There is no guest link.';
  };
  d.onclick = async e => {
    const action = e.target.dataset.g;
    if (!action) return;
    if (action === 'close') return d.close();
    /* the box closes first, so "Link copied." can be seen */
    if (action === 'share') { d.close(); return openSend('A family tree for you to look at', new URL('tree.html?k=' + link.token, location.href).href, toast); }
    if (action === 'new' && link && !confirm('The old guest link will stop working. Make a new one?')) return;
    try { show((await api('/tree/guest', { action, days: Number($('#gDays').value) })).link); }
    catch (x) { $('#gState').textContent = x.message; }
  };
  d.onclose = () => { d.onclick = d.onclose = null; };
  if (!d.open) d.showModal();
  try { show((await api('/tree/guest')).link); } catch (x) { $('#gState').textContent = x.message; }
}
