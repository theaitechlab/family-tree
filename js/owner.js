/* the website owner page. The Worker checks who is asking; this page only shows what it sends. */
import { api, session } from './api.js';

const $ = id => document.getElementById(id);
const say = text => { $('msg').textContent = text; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DEFAULTS = [['trees_per_account', 'Trees per account'], ['people_per_tree', 'People per tree'], ['adds_per_day', 'Admin additions per day'], ['deletes_per_day', 'Admin deletions per day']];
let data, openId = null;                       /* the tree in the open box; '' means the default settings */

function fail(e) {
  if (e.status === 401) { session.set(''); return location.replace('./'); }
  if (e.status === 403) { $('page').hidden = true; $('editor').close(); }
  say(e.message);
}

const row = (id, name, lines) => `<button class="row" type="button" data-tree="${esc(id)}"><span class="meta"><div class="nm">${esc(name)}</div>${lines.map(l => `<div class="sub">${esc(l)}</div>`).join('')}</span></button>`;
function draw() {
  const q = $('q').value.trim().toLowerCase();
  const found = data.trees.filter(t => t.name.toLowerCase().includes(q) || t.email.toLowerCase().includes(q));
  $('list').innerHTML = row('', 'Default settings', ['Used by every tree without its own limit'])
    + (found.map(t => row(t.id, t.name, [t.email, `${t.people} ${t.people === 1 ? 'person' : 'people'}${t.suspended ? ' · suspended' : ''}`])).join('')
      || '<p class="empty">No tree matches.</p>');
}

const field = (id, label, value, placeholder = '') => `<div class="fld"><label for="${id}">${label}</label><input id="${id}" type="number" min="0" inputmode="numeric" value="${value ?? ''}" placeholder="${placeholder}"></div>`;
function openBox(id) {
  const t = data.trees.find(x => x.id === id), d = $('editor'), L = data.limits;
  openId = id;
  d.innerHTML = `<div class="dhead"><h2 id="edTitle">${t ? esc(t.name) : 'Default settings'}</h2><button class="dclose" type="button" aria-label="Close">×</button></div>
    <div class="dbody">${t
      ? `<p>${esc(t.email)}</p>${field('oPeople', 'People limit for this tree', t.peopleLimit, L.people_per_tree)}${field('oTrees', 'Trees this owner can have', t.treeLimit, L.trees_per_account)}${field('oAdds', 'Admin additions per day', t.addsMax, L.adds_per_day)}${field('oDeletes', 'Admin deletions per day', t.deletesMax, L.deletes_per_day)}<p>Leave a box empty to use the default.</p>`
      : DEFAULTS.map(([k, label]) => field(k, label, L[k])).join('')}
      <p class="err" id="oErr" role="alert"></p></div>
    <div class="dfoot">${t ? `<button class="btn danger" type="button" id="oHold">${t.suspended ? 'Restore tree' : 'Suspend tree'}</button>` : ''}<button class="btn primary" type="button" id="oSave">Save</button></div>`;
  const q = s => d.querySelector(s);
  const number = input => input.value.trim() === '' ? null : Number(input.value);
  const send = async (path, ...bodies) => {
    const buttons = d.querySelectorAll('button');
    buttons.forEach(b => { b.disabled = true; });
    try {
      for (const body of bodies) data = await api(path, body);
      d.close(); draw(); say('Saved.');
    } catch (e) { q('#oErr').textContent = e.message; fail(e); buttons.forEach(b => { b.disabled = false; }); }
  };
  q('.dclose').onclick = () => d.close();
  q('#oSave').onclick = () => {
    if ([...d.querySelectorAll('input')].some(i => i.validity.badInput)) { q('#oErr').textContent = 'Enter a number.'; return; }
    if (!t) return send('/owner/limits', Object.fromEntries(DEFAULTS.map(([k]) => [k, number(q('#' + k))])));
    send('/owner/tree', { id: t.id, peopleLimit: number(q('#oPeople')) }, { id: t.id, treeLimit: number(q('#oTrees')) },
      { id: t.id, addsMax: number(q('#oAdds')), deletesMax: number(q('#oDeletes')) });
  };
  if (t) q('#oHold').onclick = () => {
    if (!t.suspended && !confirm(`Suspend “${t.name}”? Its owner, admins and share link will stop working until you restore it.`)) return;
    send('/owner/tree', { id: t.id, suspended: !t.suspended });
  };
  d.showModal();
}

$('signOut').onclick = async () => {
  try { await api('/auth/signout', {}); } catch (e) {}
  session.set('');
  location.replace('./');
};
$('q').oninput = draw;
$('list').onclick = e => { const b = e.target.closest('[data-tree]'); if (b) openBox(b.dataset.tree); };

async function load() {
  if (!session.get()) return location.replace('./');
  try { data = await api('/owner'); draw(); $('page').hidden = false; say(''); }
  catch (e) { fail(e); }
}
load();
