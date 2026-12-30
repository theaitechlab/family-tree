/* the website owner page. The Worker checks who is asking; this page only shows what it sends. */
import { api, session } from './api.js';

const $ = id => document.getElementById(id);
const say = text => { $('msg').textContent = text; };
const LIMITS = ['trees_per_account', 'people_per_tree', 'adds_per_day', 'deletes_per_day'];
const number = input => input.value.trim() === '' ? null : Number(input.value);

function fail(e) {
  if (e.status === 401) { session.set(''); return location.replace('./'); }
  if (e.status === 403) $('page').hidden = true;
  say(e.message);
}

/* sends one change, then redraws from the Worker's answer */
async function send(path, body, done, button) {
  button.disabled = true;
  say('Saving…');
  try { show(await api(path, body), path === '/owner/limits'); say(done); }
  catch (e) { fail(e); }
  button.disabled = false;
}

function row(t, defaultLimit) {
  const make = (tag, text) => Object.assign(document.createElement(tag), text && { textContent: text });
  const li = make('li'), name = make('strong', t.name), label = make('label', 'People limit for this tree '), input = make('input');
  const save = make('button', 'Save limit'), hold = make('button', t.suspended ? 'Restore tree' : 'Suspend tree');
  input.type = 'number'; input.min = 1; input.inputMode = 'numeric';
  input.value = t.peopleLimit ?? '';
  input.placeholder = defaultLimit;
  label.append(input);
  save.type = hold.type = 'button';
  save.onclick = () => {
    if (input.validity.badInput) return say('Enter a number, or leave it empty.');
    send('/owner/tree', { id: t.id, peopleLimit: number(input) }, 'Limit saved for ' + t.name + '.', save);
  };
  hold.onclick = () => {
    if (!t.suspended && !confirm(`Suspend “${t.name}”? Its owner, admins and share link will stop working until you restore it.`)) return;
    send('/owner/tree', { id: t.id, suspended: !t.suspended }, t.name + (t.suspended ? ' restored.' : ' suspended.'), hold);
  };
  li.append(name, make('p', t.email), make('p', `${t.people} ${t.people === 1 ? 'person' : 'people'}${t.suspended ? ' · suspended' : ''}`), label, save, hold);
  return li;
}

/* fill: put the saved limits in the boxes. Not after a tree change, so unsaved typing is kept. */
function show({ limits, trees }, fill) {
  if (fill) for (const k of LIMITS) $(k).value = limits[k];
  $('trees').replaceChildren(...trees.map(t => row(t, limits.people_per_tree)));
  if (!trees.length) $('trees').textContent = 'No trees yet.';
  $('page').hidden = false;
}

$('limits').onsubmit = e => {
  e.preventDefault();
  send('/owner/limits', Object.fromEntries(LIMITS.map(k => [k, number($(k))])), 'Limits saved.', e.target.querySelector('button'));
};

async function load() {
  if (!session.get()) return location.replace('./');
  try { show(await api('/owner'), true); say('An empty tree limit means the default is used.'); }
  catch (e) { fail(e); }
}
load();
