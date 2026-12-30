/* create a tree, start it, move between people */
import { api, session } from './api.js';
import { P, BY, setPeople, renderList, renderPerson, rootId, gone, alignKids } from './view.js';
import { openAdd } from './addform.js';
import { openEdit, openDelete } from './editform.js';
import { openSettings } from './settings.js';

const key = new URLSearchParams(location.search).get('k');   /* set for viewers with a share link */
const $ = id => document.getElementById(id);
const say = t => { $('msg').textContent = t; };
let tree, people = [];
const wide = () => matchMedia('(min-width:900px)').matches;
const homeId = () => BY[tree.home] ? tree.home : rootId();
const curId = () => { const m = location.hash.match(/^#\/p\/(.+)$/); return m && BY[m[1]] ? m[1] : null; };
const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); setTimeout(() => $('toast').classList.remove('on'), 3200); };

function route() {
  if (location.hash.length < 2) history.replaceState(null, '', '#/p/' + homeId());
  const id = curId() || (wide() ? homeId() : null);
  document.body.dataset.view = id ? 'person' : 'list';
  $('list').innerHTML = renderList(id, $('q').value);
  $('count').textContent = `${P.length} people · ${P.filter(p => !gone(p)).length} living`;
  if (!id) return;
  $('detail').innerHTML = renderPerson(BY[id], id === tree.home, tree.allowParents);
  $('crumb').textContent = BY[id].name;
  $('detail').scrollTop = 0; scrollTo(0, 0);
  if (key) $('detail').querySelector('.actions').remove();
  else if (!tree.owner) $('detail').querySelector('[data-home]')?.remove();
  alignKids();
  const box = $('ftwrap'), me = box.querySelector('.me').getBoundingClientRect(), b = box.getBoundingClientRect();
  box.scrollLeft += me.left + me.width / 2 - (b.left + b.width / 2);
}

async function load() {
  if (!key && !session.get()) return location.replace('./');
  if (key) for (const el of [...document.querySelectorAll('a[href="trees.html"]'), $('settings')]) el.hidden = true;
  try {
    const data = key ? await api('/view', { token: key }) : await api('/tree');
    tree = data.tree;
    if (!tree) return location.replace('trees.html');
    people = data.people;
    const ready = tree && data.people.length;
    $('setup').hidden = !!ready;
    $('viewer').hidden = !ready;
    $('start').hidden = !!ready;
    say(!ready && !key && !tree.owner ? 'This tree has no people yet. The owner can start it.' : '');
    if (!key) { $('settings').hidden = $('setSetup').hidden = !tree.owner; if (!tree.owner) $('start').hidden = true; }
    if (!ready) return;
    setPeople(data.people);
    $('title').textContent = document.title = tree.name;
    route();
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
  const h = e.target.closest('[data-home]');
  if (h) {
    try { await api('/tree/home', { id: h.dataset.home }); tree.home = h.dataset.home; route(); toast('Home person saved.'); }
    catch (x) { toast(x.message); }
    return;
  }
  const add = e.target.closest('[data-add]');
  if (add) { openAdd(add.dataset.add, BY[curId() || homeId()], async (id, name) => { await load(); toast(name + ' added.'); }); return; }
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act) {
    const p = BY[curId() || homeId()];
    ({ edit: openEdit, del: openDelete })[act](p, async message => {
      if (act === 'del') history.replaceState(null, '', '#/');
      await load();
      toast(message);
    });
    return;
  }
  const t = e.target.closest('[data-id]');
  if (t) location.hash = '#/p/' + t.dataset.id;
});
$('self').onclick = () => openAdd('self', null, async () => { history.replaceState(null, '', location.pathname + location.search); await load(); });
$('settings').onclick = $('setSetup').onclick = () => openSettings({ tree, people, home: people.length ? homeId() : null },
  async message => { await load(); toast(message); });
$('back').onclick = () => history.length > 1 ? history.back() : (location.hash = '#/');
$('home').onclick = () => { location.hash = '#/p/' + homeId(); };
$('listBtn').onclick = () => { location.hash = '#/'; setTimeout(() => $('q').focus(), 60); };
$('q').oninput = () => { $('list').innerHTML = renderList(curId(), $('q').value); };
addEventListener('hashchange', route);
addEventListener('resize', alignKids);
load();
