/* all calls to the Worker */
import { WORKER_URL } from './config.js';

const KEY = 'mft.session';
export const session = {
  get() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return this.memory || ''; } },
  set(v) { this.memory = v; try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} }
};

export async function api(path, body) {
  let res;
  const token = session.get();
  /* calls about one tree carry its ID from the page address */
  const t = new URLSearchParams(location.search).get('t');
  const url = WORKER_URL + path + (t && /^\/tree(\/|$)/.test(path) ? '?t=' + encodeURIComponent(t) : '');
  try {
    res = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) },
      body: body && JSON.stringify(body)
    });
  } catch (e) { throw new Error('Could not reach the server. Check your connection.'); }
  const data = await res.json().catch(() => ({}));
  /* signed in but not yet agreed: ask on the welcome page, then come back here */
  if (data.terms) {
    try { sessionStorage.setItem('mft.next', location.pathname + location.search + location.hash); } catch (e) {}
    location.replace('./#account');
  }
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: res.status });
  return data;
}
