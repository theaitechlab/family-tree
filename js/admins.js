/* the "Admins" box: the owner adds and removes helpers and sets their daily limits */
import { api } from './api.js';

export async function openAdmins() {
  const d = document.getElementById('editor');
  d.innerHTML = `<div class="dhead"><h2 id="edTitle">Admins</h2></div><div class="dbody">
    <p>Admins sign in with Gmail. They can add, edit and delete people, within daily limits.</p>
    <p id="adState" role="status">Loading…</p><ul id="adList"></ul>
    <p><label>Name <input id="adName" type="text" maxlength="60" autocomplete="off"></label></p>
    <p><label>Gmail address <input id="adEmail" type="email" style="width:100%"></label></p>
    <p><button class="btn primary" type="button" id="adAdd">Add admin</button></p>
    <div id="adLimits" hidden>
      <p><b>Daily limits for each admin</b></p>
      <p><label>Additions per day <input id="adds_per_day" type="number" min="0" inputmode="numeric"></label></p>
      <p><label>Deletions per day <input id="deletes_per_day" type="number" min="0" inputmode="numeric"></label></p>
      <p id="adMax"></p>
      <p><button class="btn ghost" type="button" id="adSave">Save limits</button></p>
      <p id="adSaved" role="status"></p>
    </div>
    <p><button class="btn ghost" type="button" id="adClose">Close</button></p></div>`;
  const $ = s => d.querySelector(s), state = t => { $('#adState').textContent = t; };
  const show = admins => {
    state(admins.length ? '' : 'No admins yet.');
    $('#adList').replaceChildren(...admins.map(({ name, email }) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.className = 'btn danger'; b.textContent = 'Remove';
      b.onclick = () => send({ action: 'remove', email });
      li.append(name ? `${name} (${email}) ` : email + ' ', b);
      return li;
    }));
  };
  const DAILY = ['adds_per_day', 'deletes_per_day'];
  /* only on opening and after saving, so adding an admin keeps unsaved typing */
  const fill = ({ limits, max }) => {
    if (!max) return;
    for (const k of DAILY) {
      const box = $('#' + k);
      box.max = max[k];
      box.placeholder = max[k];
      box.value = limits[k] == null ? '' : Math.min(limits[k], max[k]);
    }
    $('#adMax').textContent = `The most allowed is ${max.adds_per_day} additions and ${max.deletes_per_day} deletions. An empty box means the most allowed.`;
    $('#adLimits').hidden = false;
  };
  const send = async body => {
    try {
      const data = await api('/tree/admins', body);
      show(data.admins);
      if (!body) fill(data);
      if (body?.action === 'add') $('#adName').value = $('#adEmail').value = '';
    }
    catch (x) { state(x.message); }
  };
  $('#adSave').onclick = async () => {
    const note = t => { $('#adSaved').textContent = t; };
    if (DAILY.some(k => $('#' + k).validity.badInput)) return note('Enter a number, or leave it empty.');
    const values = Object.fromEntries(DAILY.map(k => [k, $('#' + k).value.trim() === '' ? null : Number($('#' + k).value)]));
    try { fill(await api('/tree/admins', { action: 'limits', ...values })); note('Limits saved.'); }
    catch (x) { note(x.message); }
  };
  $('#adAdd').onclick = () => {
    const name = $('#adName').value.trim(), email = $('#adEmail').value.trim();
    if (!name || !email) return state('Enter both the name and the Gmail address.');
    send({ action: 'add', name, email });
  };
  $('#adClose').onclick = () => d.close();
  if (!d.open) d.showModal();
  await send();
}
