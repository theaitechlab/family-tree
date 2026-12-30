/* the "Settings" box: name, home person, parents, share link, admins, download and delete. Owner only. */
import { api } from './api.js';
import { listRel } from './view.js';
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
  const options = [...people].sort((a, b) => a.name.localeCompare(b.name)).map(p =>
    `<option value="${esc(p.id)}"${p.id === home ? ' selected' : ''}>${esc(p.name)}${listRel(p) ? ' (' + esc(listRel(p)) + ')' : ''}</option>`).join('');
  dlg.innerHTML = `<div class="dhead"><h2 id="edTitle">Settings</h2><button class="dclose" type="button" data-set="close" aria-label="Close">×</button></div>
    <div class="dbody">
      <form id="setForm" novalidate style="display:block;max-height:none">
        <div class="fld"><label for="sName">Tree name</label><input id="sName" type="text" maxlength="80" autocomplete="off" value="${esc(tree.name)}"></div>
        ${people.length ? `<div class="fld"><label for="sHome">Home person</label><select id="sHome">${options}</select><small>The tree opens on this person.</small></div>` : ''}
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

  $('#setForm').onsubmit = e => {
    e.preventDefault();
    run($('#sErr'), async () => {
      const name = $('#sName').value.trim(), picked = $('#sHome')?.value;
      if (!name) throw new Error('Enter a name for the tree.');
      await api('/tree/settings', { name, allowParents: $('#sParents').checked, home: picked && picked !== home ? picked : null });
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
