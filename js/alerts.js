/* the dot on ⋮ and in the menu: messages not opened yet, and changes waiting for approval */
import { api } from './api.js';

const waiting = { inbox: false, review: false };
export const hasAlert = item => !!waiting[item];

const key = () => 'mft.seen.' + (new URLSearchParams(location.search).get('t') || '');
const seen = () => { try { return new Set(JSON.parse(localStorage.getItem(key()) || '[]')); } catch (e) { return new Set(); } };
function paint() { document.getElementById('menuBtn').classList.toggle('has-pending', waiting.inbox || waiting.review); }

export function setMessages(list) { const old = seen(); waiting.inbox = list.some(m => !old.has(m.id)); paint(); }
/* opening "Messages" clears its dot until a newer one arrives */
export function readMessages(list) {
  try { localStorage.setItem(key(), JSON.stringify(list.map(m => m.id))); } catch (e) {}
  waiting.inbox = false; paint();
}
/* this one stays until every change is approved or rejected */
export function setChanges(list) { waiting.review = list.length > 0; paint(); }

/* for the owner and admins. A failed check is skipped quietly. */
export async function checkAlerts() {
  await Promise.all([
    api('/tree/suggestions').then(r => setMessages(r.suggestions)),
    api('/tree/changes').then(r => setChanges(r.changes))
  ].map(p => p.catch(() => {})));
}
