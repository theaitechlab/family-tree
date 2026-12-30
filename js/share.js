/* the "Share" box: make, copy, extend or turn off the view link */
import { api } from './api.js';
import { SUGGEST_LINKS } from './config.js';

export async function openShare(kind = 'view') {
  const suggest = kind === 'suggest';
  const d = document.getElementById('editor');
  const tab = (value, label) => `<button type="button" data-sh="tab" data-kind="${value}" aria-pressed="${value === kind}">${label}</button>`;
  d.innerHTML = `<div class="dhead"><h2 id="edTitle">Share your tree</h2></div><div class="dbody">
    ${SUGGEST_LINKS ? `<div class="tabs" role="group" aria-label="Type of link">${tab('view', 'View only')}${tab('suggest', 'Suggest changes')}</div>` : ''}
    <p>${suggest ? '<b>For relatives who can help complete the tree.</b> They can view it and send changes. Nothing changes until you or an admin approves.'
      : '<b>For relatives who only need to look.</b> They can view the tree but not change it.'} No sign-in needed. Years are hidden. Bios are shown.</p>
    <p id="shState" role="status">Loading…</p>
    <p><input id="shUrl" readonly aria-label="${suggest ? 'Link to suggest changes' : 'View-only link'}" style="width:100%" hidden></p>
    <p><label>When you make or extend a link, it works for <select id="shDays"><option value="7">7 days</option><option value="30" selected>30 days</option><option value="365">1 year</option><option value="0">Never expires</option></select></label></p>
    <p><button class="btn primary" type="button" data-sh="copy" hidden>Copy link</button>
    <button class="btn ghost" type="button" data-sh="extend" hidden>Extend link</button>
    <button class="btn ghost" type="button" data-sh="new" hidden>Make new link</button>
    <button class="btn danger" type="button" data-sh="off" hidden>Turn off link</button>
    <button class="btn ghost" type="button" data-sh="close">Close</button></p></div>`;
  /* search this drawing of the box only, so a late answer for one tab never lands on the other */
  const body = d.querySelector('.dbody');
  const $ = s => body.querySelector(s), state = t => { $('#shState').textContent = t; };
  const show = link => {
    const url = $('#shUrl');
    url.hidden = !link;
    url.value = link ? new URL('tree.html?k=' + link.token, location.href).href : '';
    for (const k of ['copy', 'extend', 'off']) $(`[data-sh=${k}]`).hidden = !link;
    $('[data-sh=new]').hidden = false;
    $('[data-sh=new]').textContent = link ? 'Make new link' : 'Make link';
    /* so "Extend link" does not shorten a link that never expires */
    if (link && link.exp == null) $('#shDays').value = '0';
    state(!link ? 'There is no link.' : link.exp == null ? 'This link never expires.'
      : (link.exp > Date.now() ? 'Works until ' : 'Expired on ') + new Date(link.exp).toLocaleDateString('en-GB') + '.');
  };
  d.onclick = async e => {
    const action = e.target.dataset.sh;
    if (!action) return;
    if (action === 'close') return d.close();
    if (action === 'tab') {
      const next = e.target.dataset.kind;
      if (next !== kind) { openShare(next); d.querySelector(`[data-kind=${next}]`).focus(); }
      return;
    }
    if (action === 'copy') {
      try { await navigator.clipboard.writeText($('#shUrl').value); state('Link copied.'); }
      catch (x) { $('#shUrl').select(); state('Copy the selected link.'); }
      return;
    }
    if (action === 'new' && !$('#shUrl').hidden && !confirm('The old link will stop working. Make a new one?')) return;
    try { show((await api('/tree/share', { action, kind, days: Number($('#shDays').value) }))[suggest ? 'editLink' : 'link']); }
    catch (x) { state(x.message); }
  };
  d.onclose = () => { d.onclick = d.onclose = null; };
  if (!d.open) d.showModal();
  try { show((await api('/tree/share'))[suggest ? 'editLink' : 'link']); } catch (x) { state(x.message); }
}
