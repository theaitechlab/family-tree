/* people with a "suggest changes" link use the same forms as admins; what they save is sent for approval */
import { api } from './api.js';

const KEY = 'mft.by';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const saved = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
let by = saved();                                /* also kept here, for browsers that block storage */
function keep(name) { by = name; try { localStorage.setItem(KEY, name); } catch (e) {} }

/* a small window over the form. Gives the name, or '' if it was closed. */
function askName() {
  return new Promise(done => {
    const d = document.createElement('dialog');
    d.setAttribute('aria-labelledby', 'pTitle');
    d.innerHTML = `<form novalidate>
      <div class="dhead"><h2 id="pTitle">What is your name?</h2><button class="dclose" type="button" data-close aria-label="Close">×</button></div>
      <div class="dbody"><p class="linknote">The owner or an admin will see it with what you send.</p>
        <div class="fld"><input id="pBy" type="text" maxlength="60" autocomplete="name" aria-label="Your name" value="${esc(by)}"></div>
        <p class="err" role="alert"></p></div>
      <div class="dfoot"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">OK</button></div></form>`;
    let name = '';
    d.querySelectorAll('[data-close]').forEach(x => { x.onclick = () => d.close(); });
    d.querySelector('form').onsubmit = e => {
      e.preventDefault();
      name = d.querySelector('#pBy').value.trim();
      if (!name) { d.querySelector('.err').textContent = 'Enter your name.'; return; }
      keep(name);
      d.close();
    };
    d.onclose = () => { d.remove(); done(name); };
    document.body.appendChild(d);
    d.showModal();
  });
}

export const approvalNote = () => '<p class="linknote">The tree changes only after the owner or an admin approves it.</p>';
/* goes just above the buttons. Hidden until a name is known. */
export const senderLine = () => `<p class="sender" id="pAs"${by ? '' : ' hidden'}>Sending as <b>${esc(by)}</b> · <button type="button" id="pChange">Change</button></p>`;
function showSender(form) {
  const line = form.querySelector('#pAs');
  line.querySelector('b').textContent = by;
  line.hidden = !by;
}
export function bindSender(form) {
  form.querySelector('#pChange').onclick = async () => { await askName(); showSender(form); };
}

/* ask: { key }. change: { person, kind, relation, other, share, data }. form holds the "Sending as" line.
   Closing the name window sends nothing and leaves the form as it was. */
export async function sendChange(ask, form, change) {
  if (!by && !(await askName())) throw new Error('');
  showSender(form);
  await api('/propose', { token: ask.key, by, ...change });
}
