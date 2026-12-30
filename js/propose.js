/* "Suggest a change": the form for people with a "suggest changes" link */
import { api } from './api.js';
import { BY } from './view.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const field = (label, input) => `<div class="fld"><label>${label}<br>${input}</label></div>`;
const option = (v, l, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${l}</option>`;

export function openPropose(p, c) {
  const d = document.getElementById('editor'), $ = s => d.querySelector(s);
  d.innerHTML = `<div class="dhead"><h2 id="edTitle">Suggest a change</h2><button class="dclose" type="button" aria-label="Close">×</button></div><div class="dbody">
    <p>About ${esc(p.name)}. The tree changes only after the owner or an admin approves it.</p>
    ${field('Your name', '<input id="pBy" maxlength="60">')}
    ${field('What do you want to do?', `<select id="pWhat">${option('edit', 'Correct details')}${option('spouse', 'Add spouse')}${option('child', 'Add offspring')}${c.allowParents && p.parents.length < 2 ? option('parent', 'Add parent') : ''}</select>`)}
    <div id="pOtherBox">${field('Other parent', `<select id="pOther">${option('', 'Not listed')}${p.spouses.filter(i => BY[i]).map(i => option(i, esc(BY[i].name))).join('')}</select>`)}</div>
    ${field('Name', '<input id="pName" maxlength="120">')}
    ${field('Gender', `<select id="pG">${option('', 'Choose')}${option('m', 'Male')}${option('f', 'Female')}</select>`)}
    ${field('Year of birth', '<input id="pBorn" inputmode="numeric" maxlength="4">')}
    ${field('Living or passed away', `<select id="pDead">${option('', 'Not sure')}${option('no', 'Living')}${option('yes', 'Passed away')}</select>`)}
    ${field('Year of death', '<input id="pDied" inputmode="numeric" maxlength="4">')}
    ${field('Bio', '<textarea id="pBio" maxlength="4000"></textarea>')}
    <p class="err" id="pErr" role="alert"></p><p><button class="btn primary" type="button" id="pSend">Send for approval</button></p></div>`;
  let start;
  const fill = () => {
    const edit = $('#pWhat').value === 'edit';
    start = edit ? { name: p.name, g: p.g, dead: p.deceased ? 'yes' : 'no', bio: p.bio || '' } : { name: '', g: '', dead: '', bio: '' };
    $('#pName').value = start.name; $('#pG').value = start.g; $('#pDead').value = start.dead; $('#pBio').value = start.bio;
    $('#pBorn').placeholder = $('#pDied').placeholder = edit ? 'Leave empty to keep it as it is' : 'Optional';
    $('#pOtherBox').hidden = $('#pWhat').value !== 'child';
  };
  $('#pWhat').onchange = fill;
  fill();
  $('.dclose').onclick = () => d.close();
  $('#pSend').onclick = async () => {
    const what = $('#pWhat').value, edit = what === 'edit', data = {};
    for (const [k, id] of [['name', '#pName'], ['g', '#pG'], ['bio', '#pBio']]) if ($(id).value !== start[k]) data[k] = $(id).value;
    for (const [k, id] of [['born', '#pBorn'], ['died', '#pDied']]) if ($(id).value.trim()) data[k] = Number($(id).value);
    if ($('#pDead').value !== start.dead && $('#pDead').value) data.deceased = $('#pDead').value === 'yes';
    $('#pSend').disabled = true;
    try {
      await api('/propose', { token: c.key, by: $('#pBy').value, person: p.id, kind: edit ? 'edit' : 'add', relation: edit ? undefined : what, other: $('#pOther').value, data });
      d.close(); c.toast('Sent for approval.');
    } catch (e) { $('#pErr').textContent = e.message; $('#pSend').disabled = false; }
  };
  d.showModal();
}
