/* create a tree, start it, move between people */
import { api, session } from './api.js';
import { P, BY, setPeople, renderList, renderPerson, rootId, gone, alignKids } from './view.js';
import { openAdd } from './addform.js';
import { openEdit, openDelete } from './editform.js';
import { openSettings } from './settings.js';
import { openShare } from './share.js';
import { openSend } from './send.js';
import { openMenu, myId } from './menu.js';
import { checkAlerts } from './alerts.js';
import { openRelation } from './relation.js';
import { setHoroscope } from './birth.js';
import { address, keepForLater, opened, comeBack, clearComeBack } from './shared.js';

const key = new URLSearchParams(location.search).get('k');   /* set for viewers with a share link */
const $ = id => document.getElementById(id);
const say = t => { $('msg').textContent = t; };
let tree, people = [], recent, suggestRights;
const wide = () => matchMedia('(min-width:900px)').matches;
const treeHome = () => BY[tree.home] ? tree.home : rootId();
const homeId = () => BY[myId(tree.id)] ? myId(tree.id) : treeHome();   /* "Find myself" wins on this device */
const curId = () => { const m = location.hash.match(/^#\/p\/(.+)$/); return m && BY[m[1]] ? m[1] : null; };
const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); setTimeout(() => $('toast').classList.remove('on'), 3200); };

/* "Share" sends a short message and a link to this person. The link must work without signing in,
   so it uses the tree's view link. No years or other details. */
let isGuest = false;
let shareKey = key;                              /* viewers already have it; the owner's is fetched */
function sendPerson(p) {
  if (!shareKey) return openShare();             /* the owner has no view link yet */
  openSend(`${p.name} in ${tree.name}`, `${location.origin}${location.pathname}?k=${shareKey}#/p/${encodeURIComponent(p.id)}`, toast);
}
function showShare() {
  const bar = $('detail').querySelector('.sharebar');
  if (!bar) return;
  bar.hidden = !shareKey && !tree.owner;
}
async function loadShareKey() {
  if (key || !tree?.owner) return;
  try {
    const { link } = await api('/tree/share');
    shareKey = link && (link.exp == null || link.exp > Date.now()) ? link.token : null;
  } catch (x) { shareKey = null; }
  const id = curId() || homeId();
  if (BY[id]) showShare();
}
$('editor').addEventListener('close', loadShareKey);    /* the link may have changed in Settings */

/* "How are we related?" starts from you (Find myself) and the person on screen */
function related(a, b) {
  const me = BY[myId(tree.id)] ? myId(tree.id) : '', on = curId() || '';
  if (a === undefined) [a, b] = me && me !== on ? [me, on] : [on, ''];
  openRelation(a, b, shareKey && ((text, x, y) => openSend(text, `${location.origin}${location.pathname}?k=${shareKey}#/rel/${encodeURIComponent(x)}/${encodeURIComponent(y)}`, toast)));
}

function route() {
  /* a shared answer: #/rel/first/second */
  const shared = location.hash.match(/^#\/rel\/([^/]+)\/([^/]+)$/);
  if (shared) {
    const [a, b] = [shared[1], shared[2]].map(decodeURIComponent);
    history.replaceState(null, '', '#/p/' + (BY[a] ? a : homeId()));
    route();
    if (BY[a] && BY[b]) related(a, b);
    return;
  }
  if (location.hash.length < 2) history.replaceState(null, '', '#/p/' + homeId());
  const id = curId() || (wide() ? homeId() : null);
  document.body.dataset.view = id ? 'person' : 'list';
  $('list').innerHTML = renderList(id, $('q').value);
  $('count').textContent = `${P.length} people · ${P.filter(p => !gone(p)).length} living`;
  if (!id) return;
  $('detail').innerHTML = renderPerson(BY[id]);
  $('crumb').innerHTML = '<b></b>';
  $('crumb').firstChild.textContent = BY[id].name;
  $('detail').scrollTop = 0; scrollTo(0, 0);
  if (key && !suggestRights) $('detail').querySelector('.addrow').remove();   /* view-only link */
  showShare();
  alignKids();
  const box = $('ftwrap'), me = box.querySelector('.me').getBoundingClientRect(), b = box.getBoundingClientRect();
  box.scrollLeft += me.left + me.width / 2 - (b.left + b.width / 2);
}

/* "Add family member" shows who can be added */
function openAddMenu(p) {
  const item = (rel, label) => `<button class="btn ghost" type="button" data-add="${rel}">${label}</button>`;
  $('amTitle').textContent = 'Add family member to ' + p.name;
  $('amItems').innerHTML = item('spouse', p.spouses.length ? 'Add another spouse' : 'Add spouse')
    + item('child', 'Add offspring')
    + ((suggestRights || tree).allowParents && p.parents.length < 2 ? item('parent', 'Add parent') : '');
  $('addMenu').showModal();
}
$('amClose').onclick = () => $('addMenu').close();

/* the owner or an admin who arrives by a share link, such as from a saved app, gets their own rights */
async function runsTree(id) {
  try { return (await api('/trees')).trees.some(t => t.id === id && !t.suspended); }
  catch (e) { return false; }
}

async function load() {
  clearComeBack();   /* sign-in was started and then left */
  if (!key && !session.get()) return location.replace('./');
  if (key && !session.get()) for (const el of document.querySelectorAll('a[href="trees.html"]')) el.hidden = true;
  try {
    const data = key ? await api('/view', { token: key }) : await api('/tree');
    tree = data.tree;
    setHoroscope(tree.horoscope);
    if (!tree) return location.replace('trees.html');
    people = data.people;
    recent = data.recent;
    if (key && !data.guest && session.get() && await runsTree(tree.id)) return location.replace(address({ t: tree.id }, location.hash));
    if (session.get()) opened(tree.id, key);
    else if (key) keepForLater(key);
    if (key) { isGuest = data.guest; shareKey = data.viewToken; suggestRights = data.canSuggest && { key, allowParents: data.allowParents, toast }; }
    const ready = tree && data.people.length;
    $('setup').hidden = !!ready;
    $('viewer').hidden = !ready;
    $('start').hidden = !!ready;
    say(!ready && !key && !tree.owner ? 'This tree has no people yet. The owner can start it.' : '');
    if (!key) { $('setSetup').hidden = !tree.owner; if (!tree.owner) $('start').hidden = true; }
    if (!ready) return;
    setPeople(data.people);
    $('title').textContent = document.title = tree.name;
    route();
    loadShareKey();
    if (!key) checkAlerts();
  } catch (e) {
    if (e.status === 401) { session.set(''); location.replace('./'); }
    else if ($('viewer').hidden) say(e.message);
    else toast(e.message);
  }
}

$('file').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  say('Importing…');
  try {
    let people;
    try { const j = JSON.parse(await file.text()); people = j.people || j; }
    catch (x) { throw new Error('This file could not be read.'); }
    await api('/tree/import', { people });
    await load();
  } catch (x) { say(x.message); }
};
document.addEventListener('click', async e => {
  if (e.target.closest('[data-share]')) { sendPerson(BY[curId() || homeId()]); return; }
  if (e.target.closest('[data-add-menu]')) { openAddMenu(BY[curId() || homeId()]); return; }
  if (e.target.closest('#amItems button')) $('addMenu').close();
  const add = e.target.closest('[data-add]');
  if (add) { openAdd(add.dataset.add, BY[curId() || homeId()], async (id, name) => {
    if (suggestRights) return toast(name + ' sent for approval.');
    await load(); toast(name + ' added.');
  }, suggestRights); return; }
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act) {
    const p = BY[curId() || homeId()];
    const after = async message => { if (!suggestRights) await load(); toast(message); };
    if (act === 'edit') openEdit(p, after, () => openDelete(p, async message => {
      history.replaceState(null, '', '#/');
      await after(message);
    }), suggestRights);
    return;
  }
  const t = e.target.closest('[data-id]');
  if (t) location.hash = '#/p/' + t.dataset.id;
});
$('self').onclick = () => openAdd('self', null, async () => { history.replaceState(null, '', location.pathname + location.search); await load(); });
const settings = () => openSettings({ tree, people, home: people.length ? treeHome() : null },
  async message => { await load(); toast(message); });
$('setSetup').onclick = settings;
$('back').onclick = () => history.length > 1 ? history.back() : (location.hash = '#/');
$('home').onclick = () => { location.hash = '#/p/' + homeId(); };
$('menuBtn').onclick = () => openMenu({ key, guest: isGuest, treeId: tree.id, personId: curId(), recent, toast, reload: load, related: () => related(), signIn: () => { comeBack(tree.id, key, location.hash); location.assign('./'); }, settings: tree.owner && !key ? settings : null });
$('listBtn').onclick = () => { location.hash = '#/'; setTimeout(() => $('q').focus(), 60); };
$('q').oninput = () => { $('list').innerHTML = renderList(curId(), $('q').value); };
addEventListener('hashchange', route);
addEventListener('resize', alignKids);
/* look again when the app is brought back to the front */
document.addEventListener('visibilitychange', () => { if (!key && tree && document.visibilityState === 'visible') checkAlerts(); });
load();
