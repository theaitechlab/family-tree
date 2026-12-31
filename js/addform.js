/* the form for adding a person */
import { api } from './api.js';
import { P, BY } from './view.js';
import { birthFields, showBornField, readBirth } from './birth.js';
import { nameFields, readName, missing, bindName } from './name.js';
import { approvalNote, senderLine, bindSender, sendChange } from './propose.js';

const dlg = document.getElementById('editor');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const year = v => v.trim() === '' ? null : Number(v);
const seg = (name, legend, opts, on) => `<div class="fld"><span class="lbl">${legend}</span><div class="seg" role="radiogroup" aria-label="${legend}">${opts.map(([v, l]) =>
  `<input type="radio" name="${name}" id="${name}-${v}" value="${v}"${v === on ? ' checked' : ''}><label for="${name}-${v}">${l}</label>`).join('')}</div></div>`;
let busy = false;
dlg.addEventListener('cancel', e => { if (busy) e.preventDefault(); });

/* rel: self, spouse, child or parent. to: the person whose page is open. done: called after each save.
   ask: set for people with a "suggest changes" link, whose additions wait for approval. */
export function openAdd(rel, to, done, ask) {
  const title = { self: 'Add yourself', spouse: 'Add a spouse', child: 'Add offspring', parent: 'Add a parent' }[rel];
  const known = rel === 'parent' ? BY[to.parents[0]] : null;
  const partners = to ? [...to.spouses, ...(to.ex || [])].map(i => BY[i]).filter(Boolean) : [];
  let g = null;                                  /* fixed gender, or a first guess */
  if (rel === 'spouse') g = to.g === 'm' ? 'f' : 'm';
  if (known) g = known.g === 'm' ? 'f' : 'm';
  let extra = '';
  if (rel === 'spouse' && partners.length) extra = `<p class="linknote">${esc(to.name)} already has: ${partners.map(x => esc(x.name)).join(', ')}. This adds another spouse.</p>`;
  if (rel === 'child' && partners.length) {
    const one = partners.length === 1 && to.spouses.length === 1;
    extra = `<div class="fld"><label for="aOther">Other parent</label><select id="aOther">${one ? '' : '<option value="">Choose…</option>'}${partners.map(x =>
      `<option value="${x.id}">${esc(x.name)}</option>`).join('')}<option value="none">Not listed</option></select></div>`;
  }
  if (known) {
    const sibs = P.filter(o => o.id !== to.id && o.parents.length < 2 && o.parents.includes(known.id));
    const married = known.spouses.map(i => BY[i]).filter(Boolean);
    if (married.length) extra += `<p class="linknote">${esc(known.name)} is married to ${married.map(x => esc(x.name)).join(', ')}. If one of them is the other parent, don’t add them again.</p>`;
    if (sibs.length) extra += `<div class="fld"><span class="lbl">Which brothers and sisters share this parent?</span>${sibs.map(s =>
      `<label class="chk"><input type="checkbox" name="share" value="${s.id}"> ${esc(s.name)}</label>`).join('')}</div>`;
  }
  const genderFixed = rel === 'spouse' || !!known;

  dlg.innerHTML = `<form novalidate>
    <div class="dhead"><h2 id="edTitle">${title}</h2><button class="dclose" type="button" data-close aria-label="Close">×</button></div>
    <div class="dbody">
      ${to ? `<p class="linknote">For ${esc(to.name)}</p>` : ''}
      ${ask ? approvalNote() : ''}
      <p class="linknote" id="aOk" role="status"></p>
      ${nameFields(null)}
      ${genderFixed ? `<p class="linknote">${g === 'm' ? 'Male' : 'Female'}</p>` : seg('g', rel === 'parent' ? 'Father or mother' : 'Gender', rel === 'parent' ? [['m', 'Father'], ['f', 'Mother']] : [['m', 'Male'], ['f', 'Female']])}
      ${ask ? '' : birthFields(null)}
      <div class="fld"><label for="aBorn">Year of birth (optional)</label><input id="aBorn" type="number" inputmode="numeric"></div>${ask ? '' : showBornField(null)}
      ${seg('st', 'Living or passed away', [['live', 'Living'], ['gone', 'Passed away']], 'live')}
      <div class="fld" id="aDiedWrap" hidden><label for="aDied">Year of death (optional)</label><input id="aDied" type="number" inputmode="numeric"></div>
      ${extra}
      <div class="fld"><label for="aBio">Bio (optional)</label><textarea id="aBio" maxlength="4000"></textarea></div>
      <p class="err" id="aErr" role="alert"></p>
    </div>
    ${ask ? senderLine() : ''}
    <div class="dfoot">
      <button class="btn primary" type="submit" value="close">${ask ? 'Send for approval' : 'Save'}</button>
      ${rel === 'child' ? `<button class="btn ghost" type="submit" value="again" style="order:-1">${ask ? 'Send and add another' : 'Save and add another'}</button>` : ''}
    </div></form>`;

  const form = dlg.querySelector('form'), $ = s => form.querySelector(s);
  const picked = n => form.querySelector(`input[name=${n}]:checked`)?.value;
  const err = m => { $('#aErr').textContent = m; $('#aErr').scrollIntoView({ block: 'nearest' }); };
  form.onchange = () => { $('#aDiedWrap').hidden = picked('st') !== 'gone'; };
  $('[data-close]').onclick = () => { if (!busy) dlg.close(); };

  form.onsubmit = async e => {
    e.preventDefault();
    if (busy) return;
    const again = e.submitter?.value === 'again';
    const who = readName(form), name = who.name, sex = genderFixed ? g : picked('g'), other = $('#aOther');
    err(''); $('#aOk').textContent = '';
    if (missing(who)) return err(missing(who));
    if (!sex) return err(rel === 'parent' ? 'Choose father or mother.' : 'Choose male or female.');
    if (other && !other.value) return err('Choose the other parent.');
    if ($('#aBorn').validity.badInput || $('#aDied').validity.badInput) return err('Enter the year as four digits, or leave it empty.');
    busy = true;
    form.querySelectorAll('.dfoot button').forEach(x => { x.disabled = true; });
    try {
      const gone = picked('st') === 'gone';
      const born = year($('#aBorn').value), died = gone ? year($('#aDied').value) : null, bio = $('#aBio').value;
      const otherId = other && other.value !== 'none' ? other.value : null;
      const share = [...form.querySelectorAll('input[name=share]:checked')].map(x => x.value);
      let res;
      if (ask) await sendChange(ask, form, { person: to.id, kind: 'add', relation: rel, other: otherId, share,
        data: { ...who, g: sex, born, deceased: gone, died, bio } });
      else res = await api('/tree/person', { relation: rel, to: to?.id, ...who, ...readBirth(form), g: sex, born, deceased: gone, died, bio, other: otherId, share });
      if (!again) dlg.close();
      await done(res?.id, name);
      if (again) {
        /* keep the other parent, clear the rest */
        const keep = other?.value;
        form.reset();
        if (other) other.value = keep;
        $('#aDiedWrap').hidden = true;
        $('#aOk').textContent = name + (ask ? ' sent for approval.' : ' added.') + ' Enter the next one.';
        $('.dbody').scrollTop = 0;
        $('#nFirst').focus();
      }
    } catch (x) { err(x.message); }
    finally {
      busy = false;
      form.querySelectorAll('.dfoot button').forEach(x => { x.disabled = false; });
    }
  };
  if (ask) bindSender(form);
  bindName(form);
  dlg.showModal();
  $('#nFirst').focus();
}
