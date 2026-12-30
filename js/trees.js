/* the "My trees" page: list your trees and create one */
import { api, session } from './api.js';

const $ = id => document.getElementById(id);
const say = text => { $('msg').textContent = text; };
const open = id => 'tree.html?t=' + encodeURIComponent(id);
const fail = e => {
  if (e.status === 401) { session.set(''); location.replace('./'); }
  else say(e.message);
};

async function load() {
  if (!session.get()) return location.replace('./');
  try {
    if ((await api('/me')).user.role === 'owner') return location.replace('owner.html');
    const { trees, canCreate } = await api('/trees');
    $('trees').replaceChildren(...trees.map(t => {
      const li = document.createElement('li'), text = document.createElement('span'), a = document.createElement('a');
      const role = t.owned ? '' : ' · you are an admin';
      if (t.suspended) {
        text.textContent = `${t.name} · suspended by the website owner${role}`;
        li.append(text);
        return li;
      }
      text.textContent = `${t.name} (${t.people} ${t.people === 1 ? 'person' : 'people'})${role}`;
      if (t.description) {
        const about = document.createElement('small');
        about.textContent = t.description;
        text.append(about);
      }
      a.href = open(t.id);
      a.textContent = 'Open';
      li.append(text, a);
      return li;
    }));
    $('create').hidden = !canCreate;
    say('');
  } catch (e) { fail(e); }
}

$('create').onsubmit = async e => {
  e.preventDefault();
  const button = e.target.querySelector('button');
  button.disabled = true;
  try { location.assign(open((await api('/tree', { name: $('name').value, description: $('about').value })).id)); }
  catch (x) { button.disabled = false; fail(x); }
};
load();
