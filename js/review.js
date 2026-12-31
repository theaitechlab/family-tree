/* "Changes to approve": old and new values side by side, then Approve or Reject */
import { api } from './api.js';
import { setChanges } from './alerts.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LABEL = { name: 'Name', family: 'Family name', g: 'Gender', born: 'Year of birth', deceased: 'Passed away', died: 'Year of death', bio: 'Bio' };
const ADD = { spouse: 'Add spouse', child: 'Add offspring', parent: 'Add parent' };
const show = (k, v) => v == null || v === '' ? '—' : k === 'g' ? (v === 'm' ? 'Male' : 'Female') : k === 'deceased' ? (v ? 'Yes' : 'No') : esc(v);
const cell = 'style="text-align:left;vertical-align:top;padding:6px 8px 6px 0;white-space:pre-line;overflow-wrap:anywhere"';
/* the label column: break between words only, so "Bio" stays whole */
const head = 'style="text-align:left;vertical-align:top;padding:6px 8px 6px 0"';

function card(c) {
  const edit = c.kind === 'edit';
  const rows = Object.keys(LABEL).filter(k => k in c.data).map(k =>
    `<tr><th ${head}>${LABEL[k]}</th>${edit ? `<td ${cell}>${show(k, c.now?.[k])}</td>` : ''}<td ${cell}><b>${show(k, c.data[k])}</b></td></tr>`).join('');
  const warn = !c.now ? 'This person was deleted. You can only reject this.'
    : [c.changed && 'This person was changed after this was sent. Check before approving.', c.duplicate && 'Someone with this name is already in the tree. Check before approving.'].filter(Boolean).join(' ');
  return `<div class="fld" data-card="${esc(c.id)}">
    <p><b>${edit ? 'Correct details' : ADD[c.data.relation]}</b>: ${esc(c.about)}<br><small>From ${esc(c.by)}, ${new Date(c.created).toLocaleDateString()}${c.other ? '. Other parent: ' + esc(c.other) : ''}</small></p>
    <table style="width:100%;border-collapse:collapse">${edit ? `<tr><td></td><th ${cell}>Now</th><th ${cell}>Suggested</th></tr>` : ''}${rows}</table>
    ${warn ? `<p class="note" style="margin:8px 0">${warn}</p>` : ''}
    ${c.siblings.length ? `<p>Who else has this parent?<br>${c.siblings.map(s => `<label><input type="checkbox" value="${esc(s.id)}"${c.data.share?.includes(s.id) ? ' checked' : ''}> ${esc(s.name)}</label>`).join('<br>')}</p>` : ''}
    <p class="err" role="alert"></p>
    <p>${c.now ? '<button class="btn primary" type="button" data-ok="1">Approve</button> ' : ''}<button class="btn ghost" type="button" data-ok="">Reject</button></p></div>`;
}

/* c: { toast, reload } */
export async function openReview(c) {
  const d = document.getElementById('editor');
  d.innerHTML = '<div class="dhead"><h2 id="edTitle">Changes to approve</h2><button class="dclose" type="button" aria-label="Close">×</button></div><div class="dbody"><p>Loading…</p></div>';
  d.querySelector('.dclose').onclick = () => d.close();
  if (!d.open) d.showModal();
  const body = d.querySelector('.dbody');
  const load = async () => {
    try {
      const { changes } = await api('/tree/changes');
      setChanges(changes);
      body.innerHTML = changes.length ? changes.map(card).join('') : '<p>No changes are waiting.</p>';
    } catch (e) { body.textContent = e.message; }
  };
  body.onclick = async e => {
    const b = e.target.closest('[data-ok]');
    if (!b) return;
    const box = b.closest('[data-card]'), approve = !!b.dataset.ok, buttons = box.querySelectorAll('button');
    buttons.forEach(x => { x.disabled = true; });
    try {
      await api('/tree/changes', { id: box.dataset.card, approve, share: [...box.querySelectorAll('input:checked')].map(i => i.value) });
      if (approve) await c.reload();
      c.toast(approve ? 'Approved.' : 'Rejected.');
      await load();
    } catch (x) {
      box.querySelector('.err').textContent = x.message;
      buttons.forEach(x => { x.disabled = false; });
    }
  };
  await load();
}
