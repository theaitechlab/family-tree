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

/* one tree in either list. to is empty when it can't be opened. */
function item(id, label, about, to, extra) {
  const li = document.createElement('li'), text = make('span', (mine.main === id ? '★ Main tree: ' : '') + label);
  if (about) text.append(make('small', about));
  li.append(text);
  if (to) {
    li.append(Object.assign(make('a', 'Open'), { href: address(to) }),
      button(mine.main === id ? 'Unset main tree' : 'Set as main tree', async () => { mine = await api('/mine/main', { id: mine.main === id ? '' : id }); draw(); }));
  }
  if (extra) li.append(extra);
  return li;
}

function draw() {
  $('trees').replaceChildren(...own.map(t => {
    const role = t.owned ? '' : ' · you are an admin';
    if (t.suspended) return item(t.id, `${t.name} · suspended by the website owner${role}`);
    return item(t.id, `${t.name} (${t.people} ${t.people === 1 ? 'person' : 'people'})${role}`, t.description, { t: t.id });
  }));
  $('sharedBox').hidden = !mine.shared.length;
  $('shared').replaceChildren(...mine.shared.map(t => item(t.id, t.name, t.ok ? '' : 'This link no longer works.', t.ok && { k: t.token },
    button('Remove', async () => { mine = await api('/mine/remove', { id: t.id }); draw(); }))));
}

async function load() {
  if (!session.get()) return location.replace('./');
  try {
    if ((await api('/me')).user.role === 'owner') return location.replace('owner.html');
    const [list, saved] = await Promise.all([api('/trees'), api('/mine')]);
    own = list.trees;
    mine = saved;
    draw();
    $('newPick').hidden = !list.canCreate;
    $('choices').hidden = false;
    say('');
  } catch (e) { fail(e); }
}

/* a text box shows only after its choice is tapped */
function pick(form, field) {
  $('create').hidden = form !== 'create';
  $('paste').hidden = form !== 'paste';
  say('');
  $(field).focus();
}
$('newPick').onclick = () => pick('create', 'name');
$('sharedPick').onclick = () => pick('paste', 'link');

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
