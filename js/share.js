/* the "Share" box: make, copy, extend or turn off the view link */
import { api } from './api.js';

export async function openShare() {
  const d = document.getElementById('editor');
  d.innerHTML = `<div class="dhead"><h2 id="edTitle">Share this tree</h2></div><div class="dbody">
    <p>Anyone with the link can view the tree without signing in. Years are hidden. Bios are shown.</p>
    <p id="shState" role="status">Loading…</p>
    <p><input id="shUrl" readonly aria-label="Share link" style="width:100%" hidden></p>
    <p><label>Works for <select id="shDays"><option value="7">7 days</option><option value="30" selected>30 days</option><option value="365">1 year</option><option value="0">Never expires</option></select></label></p>
    <p><button class="btn primary" type="button" data-sh="copy" hidden>Copy link</button>
    <button class="btn ghost" type="button" data-sh="extend" hidden>Extend link</button>
    <button class="btn ghost" type="button" data-sh="new">Make new link</button>
    <button class="btn danger" type="button" data-sh="off" hidden>Turn off link</button>
    <button class="btn ghost" type="button" data-sh="close">Close</button></p></div>`;
  const $ = s => d.querySelector(s), state = t => { $('#shState').textContent = t; };
  const show = link => {
    const url = $('#shUrl');
    url.hidden = !link;
    url.value = link ? new URL('tree.html?k=' + link.token, location.href).href : '';
    for (const k of ['copy', 'extend', 'off']) $(`[data-sh=${k}]`).hidden = !link;
    state(!link ? 'There is no link.' : link.exp == null ? 'This link never expires.'
      : (link.exp > Date.now() ? 'Works until ' : 'Expired on ') + new Date(link.exp).toLocaleDateString('en-GB') + '.');
  };
  d.onclick = async e => {
    const action = e.target.dataset.sh;
    if (!action) return;
    if (action === 'close') return d.close();
    if (action === 'copy') {
      try { await navigator.clipboard.writeText($('#shUrl').value); state('Link copied.'); }
      catch (x) { $('#shUrl').select(); state('Copy the selected link.'); }
      return;
    }
    if (action === 'new' && !$('#shUrl').hidden && !confirm('The old link will stop working. Make a new one?')) return;
    try { show((await api('/tree/share', { action, days: Number($('#shDays').value) })).link); }
    catch (x) { state(x.message); }
  };
  d.onclose = () => { d.onclick = d.onclose = null; };
  if (!d.open) d.showModal();
  try { show((await api('/tree/share')).link); } catch (x) { state(x.message); }
}
