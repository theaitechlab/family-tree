/* the "My trees" page: your own trees, trees shared with you, and the two ways to get one */
import { api, session } from './api.js';
import { address, tokenIn } from './shared.js';

const $ = id => document.getElementById(id);
const say = text => { $('msg').textContent = text; };
const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
const button = (text, run) => Object.assign(make('button', text), { type: 'button', onclick: () => run().catch(fail) });
const fail = e => {
  if (e.status === 401) { session.set(''); location.replace('./'); }
  else say(e.message);
};
let own = [], mine = { shared: [], main: null };

const closeMenus = () => {
  document.querySelectorAll('.menu').forEach(m => { m.hidden = true; });
  document.querySelectorAll('.dots').forEach(d => d.setAttribute('aria-expanded', 'false'));
};
document.addEventListener('click', e => { if (!e.target.closest('.dots')) closeMenus(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(); });

/* one tree in either list: tap it to open. to is empty when it can't be opened. */
function item(id, label, about, to, remove) {
  const li = document.createElement('li'), card = make(to ? 'a' : 'span', label);
  card.className = 'tree';
  if (to) card.href = address(to);
  for (const line of [mine.main === id && '★ Main tree', about]) if (line) card.append(make('small', line));
  li.append(card);
  const actions = [];
  if (to || mine.main === id) actions.push(button(mine.main === id ? 'Stop using as main tree' : 'Set as main tree',
    async () => { mine = await api('/mine/main', { id: mine.main === id ? '' : id }); draw(); }));
  if (remove) actions.push(button('Remove from my list', remove));
  if (!actions.length) return li;
  const menu = make('div', ''), dots = make('button', '⋮');
  menu.className = 'menu';
  menu.hidden = true;
  menu.append(...actions);
  Object.assign(dots, { type: 'button', className: 'dots', onclick: () => {
    const open = menu.hidden;
    closeMenus();
    menu.hidden = !open;
    dots.setAttribute('aria-expanded', String(open));
  } });
  dots.setAttribute('aria-label', 'Options for ' + label);
  dots.setAttribute('aria-expanded', 'false');
  li.append(dots, menu);
  return li;
}

function draw() {
  $('trees').replaceChildren(...own.map(t => {
    const role = t.owned ? '' : ' · you are an admin';
    if (t.suspended) return item(t.id, t.name, `Suspended by the website owner${role}`);
    return item(t.id, t.name, `${t.people} ${t.people === 1 ? 'person' : 'people'}${role}${t.description ? ' · ' + t.description : ''}`, { t: t.id });
  }));
  $('sharedBox').hidden = !mine.shared.length;
  $('shared').replaceChildren(...mine.shared.map(t => item(t.id, t.name, t.ok ? '' : 'This link no longer works.', t.ok && { k: t.token },
    async () => {
      if (!confirm(`Remove “${t.name}” from your list?`)) return;
      mine = await api('/mine/remove', { id: t.id });
      draw();
      start();
    })));
}

/* with no trees yet, the choices show at once; otherwise they wait behind "+ Add a tree" */
let canCreate = false;
const empty = () => !own.length && !mine.shared.length;
function show(part) {
  for (const id of ['add', 'choices', 'create', 'paste']) $(id).hidden = id !== part;
  $('choicesTitle').hidden = empty();
  say('');
}
const start = () => show(empty() ? 'choices' : 'add');

async function load() {
  if (!session.get()) return location.replace('./');
  try {
    if ((await api('/me')).user.role === 'owner') return location.replace('owner.html');
    const [list, saved] = await Promise.all([api('/trees'), api('/mine')]);
    own = list.trees;
    mine = saved;
    draw();
    canCreate = list.canCreate;
    $('newPick').hidden = !canCreate;
    start();
  } catch (e) { fail(e); }
}

/* a text box shows only after its choice is tapped */
function pick(form, field) {
  show(form);
  $(field).focus();
}
$('add').onclick = () => show('choices');
$('newPick').onclick = () => pick('create', 'name');
$('sharedPick').onclick = () => pick('paste', 'link');
document.querySelectorAll('[data-back]').forEach(b => { b.onclick = () => show('choices'); });
/* "Back" from the two choices is the list itself */
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('choices').hidden) start(); });

async function send(e, run) {
  e.preventDefault();
  const b = e.target.querySelector('button');
  b.disabled = true;
  try { await run(); }
  catch (x) { b.disabled = false; fail(x); }
}
$('create').onsubmit = e => send(e, async () => location.assign(address({ t: (await api('/tree', { name: $('name').value, description: $('about').value })).id })));
$('paste').onsubmit = e => send(e, async () => {
  const token = tokenIn($('link').value);
  if (!token) throw new Error('That does not look like a tree link. Copy the whole link and paste it again.');
  const r = await api('/mine/shared', { token });
  location.assign(address(r.own ? { t: r.id } : { k: token }));
});
load();
