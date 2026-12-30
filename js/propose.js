/* people with a "suggest changes" link use the same forms as admins; what they save is sent for approval */
import { api } from './api.js';

const KEY = 'mft.by';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lastName = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };

export const yourName = () => `<p class="linknote">The tree changes only after the owner or an admin approves it.</p>
  <div class="fld"><label for="pBy">Your name</label><input id="pBy" type="text" maxlength="60" value="${esc(lastName())}"></div>`;

/* ask: { key }. change: { person, kind, relation, other, share, data }. form holds the "Your name" box. */
export async function sendChange(ask, form, change) {
  const by = form.querySelector('#pBy').value.trim();
  if (!by) throw new Error('Enter your name.');
  await api('/propose', { token: ask.key, by, ...change });
  try { localStorage.setItem(KEY, by); } catch (e) {}
}
