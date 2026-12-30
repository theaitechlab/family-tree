/* the "Settings" box: name, home person, parents, share link, admins, download and delete. Owner only. */
import { api } from './api.js';
import { BY, renderList } from './view.js';
import { openShare } from './share.js';
import { openAdmins } from './admins.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dlg = document.getElementById('editor');
let busy = false;
dlg.addEventListener('cancel', e => { if (busy) e.preventDefault(); });

/* saves the whole tree as a file that "Import" accepts */
async function download() {
  const { tree, people } = await api('/tree');
  if (!tree) throw new Error('Tree not found.');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ name: tree.name, people }, null, 2)], { type: 'application/json' }));
  a.download = (tree.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'family-tree') + '-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/* tree: { name, allowParents }, people: everyone, home: the current home person's id */
export function openSettings({ tree, people, home }, saved) {
  let chosen = null;                             /* a new home person, not yet saved */
  dlg.innerHTML = `<div class="dhead"><h2 id="edTitle">Settings</h2><button class="dclose" type="button" data-set="close" aria-label="Close">×</button></div>
    <div class="dbody">
      <form id="setForm" novalidate style="display:block;max-height:none">
        <div class="fld"><label for="sName">Tree name</label><input id="sName" type="text" maxlength="80" autocomplete="off" value="${esc(tree.name)}"></div>
        <div class="fld"><label for="sAbout">Description</label><textarea id="sAbout" maxlength="500" placeholder="Write something about the tree">${esc(tree.description)}</textarea></div>
        ${people.length ? `<div class="fld"><label for="sHome">Home person</label><input id="sHome" type="search" placeholder="${esc(BY[home]?.name || 'Search by name')}" autocomplete="off"><div id="sHomeList" class="homelist"></div><small id="sHomeNote">The tree opens on this person. Type a name to change it.</small></div>` : ''}
        <div class="fld"><label class="chk"><input type="checkbox" id="sParents"${tree.allowParents ? ' checked' : ''}> Allow adding parents</label></div>
        <button class="btn primary wide" type="submit">Save settings</button>
      </form>
      <p class="err" id="sErr" role="alert"></p>
      <div class="fld"><span class="lbl">Who can see and help</span>
        <button class="btn ghost wide" type="button" data-set="share">Share link</button>
        <button class="btn ghost wide" type="button" data-set="admins" style="margin-top:8px">Admins</button></div>
      <div class="fld"><span class="lbl">Your data</span>
        <button class="btn ghost wide" type="button" data-set="download">Download tree</button>
        <small>The file includes years and bios. Keep it private.</small></div>
      <div class="fld"><button class="btn danger wide" type="button" data-set="ask">Delete tree</button></div>
      <div class="fld" id="sDelete" hidden>
        <p>This deletes the tree, everyone in it, its share link and its admins. It can’t be undone. Download the tree first if you may need it.</p>
        <label for="sConfirm">To confirm, type the tree name: ${esc(tree.name)}</label>
        <input id="sConfirm" type="text" autocomplete="off">
        <button class="btn danger wide" type="button" data-set="delete" style="margin-top:8px">Delete this tree for good</button>
        <p class="err" id="sDelErr" role="alert"></p>
      </div>
    </div>`;
  const $ = s => dlg.querySelector(s);
  /* one action at a time; the box stays open while it runs */
  const run = async (errorBox, work) => {
    if (busy) return;
    const buttons = dlg.querySelectorAll('button');
    errorBox.textContent = '';
    busy = true;
    buttons.forEach(x => { x.disabled = true; });
    try { await work(); }
    catch (x) { errorBox.textContent = x.message; errorBox.scrollIntoView({ block: 'nearest' }); }
    finally { busy = false; buttons.forEach(x => { x.disabled = false; }); }
  };

  const q = $('#sHome'), found = $('#sHomeList');
  if (q) {
    q.oninput = () => { found.innerHTML = q.value.trim() ? renderList(chosen || home, q.value) : ''; };
    q.onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };
    found.onclick = e => {
      const row = e.target.closest('[data-id]');
      if (!row) return;
      e.stopPropagation();                       /* don't open that person's page */
      chosen = row.dataset.id;
      q.value = '';
      q.placeholder = BY[chosen].name;
      found.innerHTML = '';
      $('#sHomeNote').textContent = 'Tap “Save settings” to keep ' + BY[chosen].name + ' as the home person.';
    };
  }

  $('#setForm').onsubmit = e => {
    e.preventDefault();
    run($('#sErr'), async () => {
      const name = $('#sName').value.trim(), picked = chosen;
      if (!name) throw new Error('Enter a name for the tree.');
      await api('/tree/settings', { name, description: $('#sAbout').value, allowParents: $('#sParents').checked, home: picked && picked !== home ? picked : null });
      dlg.close();
      await saved('Settings saved.');
    });
  };
  const actions = {
    close: () => { if (!busy) dlg.close(); },
    share: () => { if (!busy) openShare(); },
    admins: () => { if (!busy) openAdmins(); },
    download: () => run($('#sErr'), download),
    ask: () => { $('#sDelete').hidden = false; $('#sConfirm').focus(); $('#sDelete').scrollIntoView({ block: 'nearest' }); },
    delete: () => run($('#sDelErr'), async () => {
      await api('/tree/delete', { name: $('#sConfirm').value });
      location.replace('trees.html');
    })
  };
  dlg.querySelectorAll('[data-set]').forEach(x => { x.onclick = () => actions[x.dataset.set](); });
  dlg.showModal();
}
