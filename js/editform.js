/* edit and delete people in the tree */
import { api } from './api.js';
import { P, BY, listRel } from './view.js';
import { birthFields, showBornField, readBirth } from './birth.js';
import { nameFields, readName, missing, bindName } from './name.js';
import { approvalNote, senderLine, bindSender, sendChange } from './propose.js';

const dlg = document.getElementById('editor');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const year = v => v.trim() === '' ? null : Number(v);
const radio = (name, value, label, on) => `<input type="radio" name="${name}" id="${name}-${value}" value="${value}"${on ? ' checked' : ''}><label for="${name}-${value}">${label}</label>`;
let busy = false;
dlg.addEventListener('cancel', e => { if (busy) e.preventDefault(); });

/* one dialog shell for both. save() returns the message to show afterwards. */
function open(title, body, button, save, done, first = '', above = '') {
  dlg.innerHTML = `<form novalidate>
    <div class="dhead"><h2 id="edTitle">${title}</h2><button class="dclose" type="button" data-close aria-label="Close">×</button></div>
    <div class="dbody">${body}<p class="err" id="eErr" role="alert"></p></div>
    ${above}<div class="dfoot">${first}<button class="btn ghost" type="button" data-close>Cancel</button>${button}</div></form>`;
  const form = dlg.querySelector('form');
  form.querySelectorAll('[data-close]').forEach(x => { x.onclick = () => { if (!busy) dlg.close(); }; });
  form.onsubmit = async e => {
    e.preventDefault();
    if (busy || !save) return;
    const err = form.querySelector('#eErr'), buttons = form.querySelectorAll('.dfoot button');
    err.textContent = '';
    busy = true;
    buttons.forEach(x => { x.disabled = true; });
    try {
      const message = await save(form);
      dlg.close();
      await done(message);
    } catch (x) { err.textContent = x.message; err.scrollIntoView({ block: 'nearest' }); }
    finally { busy = false; buttons.forEach(x => { x.disabled = false; }); }
  };
  dlg.showModal();
  return form;
}

/* ask: set for people with a "suggest changes" link. They can't delete, and don't see years. */
export function openEdit(p, done, onDelete, ask) {
  const hint = ask ? ' placeholder="Leave empty to keep it as it is"' : '';
  const body = `${ask ? approvalNote() : ''}${nameFields(p)}
    <div class="fld"><span class="lbl">Gender</span><div class="seg" role="radiogroup" aria-label="Gender">${radio('g', 'm', 'Male', p.g === 'm')}${radio('g', 'f', 'Female', p.g === 'f')}</div></div>
    ${ask ? '' : birthFields(p)}
    <div class="fld"><label for="eBorn">Year of birth (optional)</label><input id="eBorn" type="number" inputmode="numeric" value="${p.born ?? ''}"${hint}></div>${ask ? '' : showBornField(p)}
    <div class="fld"><span class="lbl">Living or passed away</span><div class="seg" role="radiogroup" aria-label="Living or passed away">${radio('st', 'live', 'Living', !p.deceased)}${radio('st', 'gone', 'Passed away', p.deceased)}</div></div>
    <div class="fld" id="eDiedWrap"${p.deceased ? '' : ' hidden'}><label for="eDied">Year of death (optional)</label><input id="eDied" type="number" inputmode="numeric" value="${p.died ?? ''}"${hint}></div>
    <div class="fld"><label for="eBio">Bio (optional)</label><textarea id="eBio" maxlength="4000">${esc(p.bio)}</textarea></div>`;
  const form = open('Edit details', body, `<button class="btn primary" type="submit">${ask ? 'Send for approval' : 'Save'}</button>`, async f => {
    const $ = s => f.querySelector(s), picked = n => $(`input[name=${n}]:checked`)?.value;
    const who = readName(f);
    if (missing(who)) throw new Error(missing(who));
    if ($('#eBorn').validity.badInput || $('#eDied').validity.badInput) throw new Error('Enter the year as four digits, or leave it empty.');
    const deceased = picked('st') === 'gone';
    if (ask) {
      /* send only what was changed, so nothing else is overwritten */
      const now = { name: who.name, g: picked('g'), deceased, bio: $('#eBio').value };
      const was = { name: p.name, g: p.g, deceased: !!p.deceased, bio: p.bio || '' };
      const data = Object.fromEntries(Object.entries(now).filter(([k, v]) => v !== was[k]));
      if (who.name !== p.name || who.family !== (p.family || '')) Object.assign(data, who);
      if ($('#eBorn').value) data.born = year($('#eBorn').value);
      if (deceased && $('#eDied').value) data.died = year($('#eDied').value);
      await sendChange(ask, f, { person: p.id, kind: 'edit', data });
      return 'Sent for approval.';
    }
    await api('/tree/person/edit', { id: p.id, ...who, ...readBirth(f), g: picked('g'), born: year($('#eBorn').value),
      deceased, died: deceased ? year($('#eDied').value) : null, bio: $('#eBio').value });
    return 'Changes saved.';
  }, done, ask ? '' : '<button class="btn danger" type="button" id="del">Delete</button>', ask ? senderLine() : '');
  if (ask) bindSender(form);
  bindName(form);
  if (!ask) form.querySelector('#del').onclick = () => { if (!busy) { dlg.close(); onDelete(); } };
  form.onchange = () => { form.querySelector('#eDiedWrap').hidden = form.querySelector('input[name=st]:checked').value !== 'gone'; };
}

export function openDelete(p, done) {
  const kids = P.filter(c => c.parents.includes(p.id) || c.birth?.includes(p.id));
  if (kids.length) return open('Delete ' + esc(p.name), `<p>${esc(p.name)} can’t be deleted because they have children: ${kids.map(c => esc(c.name)).join(', ')}.</p>`, '', null, done);
  open('Delete ' + esc(p.name), `<p>Delete ${esc(p.name)} from the tree? This can’t be undone.</p>`,
    '<button class="btn danger" type="submit">Delete</button>', async () => {
      await api('/tree/person/delete', { id: p.id });
      return p.name + ' deleted.';
    }, done);
}
