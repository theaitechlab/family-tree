/* the ⋮ menu: save as an app, my trees, recently added people, find myself, how we are related, suggestions, settings, sign in or out */
import { api, session } from './api.js';
import { hasAlert, readMessages } from './alerts.js';
import { openGuest } from './guest.js';
import { openReview } from './review.js';
import { saveApp, installed } from './install.js';
import { P, BY, listRel } from './view.js';

const $id = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const meKey = id => 'mft.me.' + id;
export const myId = treeId => { try { return localStorage.getItem(meKey(treeId)) || ''; } catch (e) { return ''; } };
const row = (p, attr) => `<button class="btn ghost" type="button" ${attr}="${esc(p.id)}">${esc(p.name)}${listRel(p) ? `<br><small>${esc(listRel(p))}</small>` : ''}</button>`;

/* the last 30 days, at most 50, newest first. Viewers get only the IDs, never the dates. */
function recentIds(recent) {
  if (recent) return recent;
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  return P.filter(p => p.added >= since).sort((a, b) => b.added.localeCompare(a.added)).slice(0, 50).map(p => p.id);
}

function box(title, body) {
  const d = $id('editor');
  d.innerHTML = `<div class="dhead"><h2 id="edTitle">${title}</h2><button class="dclose" type="button" aria-label="Close">×</button></div><div class="dbody">${body}</div>`;
  d.querySelector('.dclose').onclick = () => d.close();
  if (!d.open) d.showModal();
  return d;
}
const go = id => { $id('editor').close(); location.hash = '#/p/' + id; };

function showRecent(c) {
  const list = recentIds(c.recent).map(i => BY[i]).filter(Boolean);
  const d = box('Recently added people', list.length ? `<div class="picks">${list.map(p => row(p, 'data-go')).join('')}</div>` : '<p>No one was added in the last 30 days.</p>');
  d.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => go(b.dataset.go); });
}

function findMyself(c) {
  const d = box('Find myself', `<p>Choose your name. The tree will then open on you, on this device.</p>
    <div class="fld"><input id="mQ" type="search" placeholder="Type your name" aria-label="Type your name" autocomplete="off"></div>
    <div class="picks" id="mList"></div>${BY[myId(c.treeId)] ? '<p><button class="btn ghost" type="button" id="mClear">Stop opening on me</button></p>' : ''}`);
  const save = id => { try { id ? localStorage.setItem(meKey(c.treeId), id) : localStorage.removeItem(meKey(c.treeId)); return true; } catch (e) { return false; } };
  const q = d.querySelector('#mQ');
  q.oninput = () => {
    const t = q.value.trim().toLowerCase();
    d.querySelector('#mList').innerHTML = t ? P.filter(p => p.name.toLowerCase().includes(t)).slice(0, 30).map(p => row(p, 'data-me')).join('') || '<p>No one matches.</p>' : '';
    d.querySelectorAll('[data-me]').forEach(b => { b.onclick = () => { const ok = save(b.dataset.me); go(b.dataset.me); c.toast(ok ? 'The tree will now open on you.' : 'This browser could not save your choice.'); }; });
  };
  const clear = d.querySelector('#mClear');
  if (clear) clear.onclick = () => { save(''); d.close(); c.toast('Saved.'); };
  q.focus();
}

function makeSuggestion(c) {
  const p = BY[c.personId];
  const d = box('Make a suggestion', `<p>The people who run this tree will read it.${p ? ' About: ' + esc(p.name) + '.' : ''}</p>
    <div class="fld"><label for="sgName">Your name</label><input id="sgName" type="text" maxlength="60"></div>
    <div class="fld"><label for="sgText">Your suggestion</label><textarea id="sgText" maxlength="1000"></textarea></div>
    <p class="err" id="sgErr" role="alert"></p><p><button class="btn primary" type="button" id="sgSend">Send</button></p>`);
  const send = d.querySelector('#sgSend');
  send.onclick = async () => {
    send.disabled = true;
    try {
      await api('/suggest', { token: c.key, person: p?.id, name: d.querySelector('#sgName').value, text: d.querySelector('#sgText').value });
      d.close(); c.toast('Suggestion sent.');
    } catch (e) { d.querySelector('#sgErr').textContent = e.message; send.disabled = false; }
  };
}

async function showSuggestions(c) {
  const d = box('Messages', '<p>Loading…</p>'), body = d.querySelector('.dbody');
  const draw = list => {
    readMessages(list);
    body.innerHTML = list.length ? list.map(s => `<div class="fld"><p><b>${esc(s.name)}</b>${BY[s.person] ? ' about ' + esc(BY[s.person].name) : ''}</p><p style="white-space:pre-line;overflow-wrap:anywhere">${esc(s.text)}</p>
      <p>${BY[s.person] ? `<button class="btn ghost" type="button" data-go="${esc(s.person)}">Open person</button>` : ''}<button class="btn ghost" type="button" data-done="${esc(s.id)}">Done, remove</button></p></div>`).join('') : '<p>No messages waiting.</p>';
    body.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => go(b.dataset.go); });
    body.querySelectorAll('[data-done]').forEach(b => { b.onclick = async () => {
      try { draw((await api('/tree/suggestions', { id: b.dataset.done })).suggestions); } catch (e) { c.toast(e.message); }
    }; });
  };
  try { draw((await api('/tree/suggestions')).suggestions); } catch (e) { body.textContent = e.message; }
}

const THEMES = { light: 'Chinar (default)', dal: 'Dal Lake', saffron: 'Saffron', dark: 'Dark', auto: 'Same as phone' };
function chooseTheme() {
  const d = box('Theme', Object.entries(THEMES).map(([v, l]) => `<p><button class="btn ${v === window.theme.get() ? 'primary' : 'ghost'}" type="button" data-theme-pick="${v}" aria-pressed="${v === window.theme.get()}">${l}</button></p>`).join(''));
  d.querySelectorAll('[data-theme-pick]').forEach(b => { b.onclick = () => { window.theme.set(b.dataset.themePick); d.close(); }; });
}

async function signOut() {
  try { await api('/auth/signout', {}); } catch (e) {}
  session.set('');
  location.assign('./');
}

/* which account is signed in, under the "Menu" title. It is fetched as the page loads, so the menu does not change height after it opens (that can stop it scrolling on iPhone). */
const who = { token: null, text: '' };
async function loadWho() {
  const token = session.get();
  if (!token || (who.token === token && who.text)) return;
  who.token = token;
  who.text = '';
  try {
    const { user } = await api('/me');
    if (who.token !== token) return;
    who.text = 'Signed in as ' + (user.name ? user.name + ' (' + user.email + ')' : user.email);
    $id('menuWho').textContent = who.text;
  } catch (e) {}
}
loadWho();
function showWho() {
  const line = $id('menuWho'), token = session.get();
  line.hidden = !token;
  if (!token) return;
  loadWho();
  line.textContent = who.text || 'Signed in';
}

/* c: { key, treeId, personId, recent, toast, settings }. settings is set for the tree owner only; viewers have a key. */
export function openMenu(c) {
  const menu = $id('menu');
  /* [heading, options]; an option that does not apply is left out, and so is an empty group */
  const groups = [
    ['Explore', [['me', 'Find myself'], ['rel', 'How are we related?'], ['recent', 'Recently added people']]],
    ['From your family', [!c.key && ['inbox', 'Messages'], !c.key && ['review', 'Changes to approve']]],
    ['Manage', [!c.key && ['trees', 'My trees'], !c.key && ['guest', 'Guest link'], c.settings && ['settings', 'Settings']]],
    ['Appearance', [['theme', 'Theme: ' + THEMES[window.theme.get()]]]],
    ['', [c.key && !c.guest && ['suggest', 'Make a suggestion'], !installed() && ['app', 'Save as an app'], !c.key ? ['out', 'Sign out'] : session.get() ? ['trees', 'My trees'] : ['in', 'Sign in']]]
  ];
  $id('menuItems').innerHTML = groups.map(([title, items]) => {
    const buttons = items.filter(Boolean).map(([a, l]) => `<button class="btn ghost${hasAlert(a) ? ' has-pending' : ''}" type="button" data-menu-item="${a}"${hasAlert(a) ? ` aria-label="${l}, new"` : ''}>${l}</button>`).join('');
    return buttons && (title ? `<h3 class="mhead">${title}</h3>` : '<hr class="mline">') + buttons;
  }).join('');
  $id('menuItems').onclick = e => {
    const a = e.target.dataset.menuItem;
    if (!a) return;
    menu.close();
    ({ theme: chooseTheme, app: saveApp, trees: () => location.assign('trees.html'), settings: c.settings, guest: openGuest, recent: showRecent, me: findMyself, rel: c.related, suggest: makeSuggestion, inbox: showSuggestions, review: openReview, in: c.signIn, out: signOut })[a](c);
  };
  $id('menuClose').onclick = () => menu.close();
  showWho();
  menu.showModal();
  $id('menuItems').scrollTop = 0;
}
