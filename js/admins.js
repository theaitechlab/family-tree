/* the "Admins" box: the owner adds and removes helpers */
import { api } from './api.js';

export async function openAdmins() {
  const d = document.getElementById('editor');
  d.innerHTML = `<div class="dhead"><h2 id="edTitle">Admins</h2></div><div class="dbody">
    <p>Admins sign in with Gmail. They can add, edit and delete people, within daily limits.</p>
    <p id="adState" role="status">Loading…</p><ul id="adList"></ul>
    <p><label>Name <input id="adName" type="text" maxlength="60" autocomplete="off"></label></p>
    <p><label>Gmail address <input id="adEmail" type="email" style="width:100%"></label></p>
    <p><button class="btn primary" type="button" id="adAdd">Add admin</button>
    <button class="btn ghost" type="button" id="adClose">Close</button></p></div>`;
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
  const send = async body => {
    try { show((await api('/tree/admins', body)).admins); if (body?.action === 'add') $('#adName').value = $('#adEmail').value = ''; }
    catch (x) { state(x.message); }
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
