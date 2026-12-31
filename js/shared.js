/* shared trees and the home page. Links opened before sign-in wait on this device until the account can keep them. */
import { api } from './api.js';

const KEY = 'mft.shared', BACK = 'mft.back';
const read = (store, key) => { try { return JSON.parse(store().getItem(key)); } catch (e) { return null; } };
const write = (store, key, v) => { try { v ? store().setItem(key, JSON.stringify(v)) : store().removeItem(key); } catch (e) {} };
const local = () => localStorage, tab = () => sessionStorage;
const q = encodeURIComponent;
export const address = (to, hash = '') => (to.t ? 'tree.html?t=' + q(to.t) : 'tree.html?k=' + q(to.k)) + hash;

export const keepForLater = token => write(local, KEY, [token, ...(read(local, KEY) || []).filter(t => t !== token)].slice(0, 10));
/* the link inside whatever was pasted, such as a whole WhatsApp message */
export const tokenIn = text => (String(text).match(/[?&]k=([\w-]+)/) || String(text).trim().match(/^([0-9a-f]{48})$/) || [])[1] || '';

/* opening a tree while signed in makes it the tree used last. A shared one is also saved. */
export async function opened(id, token) {
  try {
    if (token) await api('/mine/shared', { token });
    await api('/mine/last', { id });
  } catch (e) {}
}

/* "Sign in" was tapped on a shared tree */
export const comeBack = (id, key, hash) => write(tab, BACK, { id, key, hash });
export const clearComeBack = () => write(tab, BACK, null);

export async function homePage() {
  try {
    const { open } = await api('/mine');
    return open ? address(open) : 'trees.html';
  } catch (e) { return 'trees.html'; }
}

/* back to the tree they were looking at, with their own rights if they have any; otherwise home */
export async function afterSignIn() {
  for (const token of (read(local, KEY) || []).reverse()) {
    try { await api('/mine/shared', { token }); } catch (e) {}
  }
  write(local, KEY, null);
  const back = read(tab, BACK);
  clearComeBack();
  if (!back) return homePage();
  try {
    const mine = (await api('/trees')).trees.find(t => t.id === back.id && !t.suspended);
    if (mine) return address({ t: mine.id }, back.hash);
  } catch (e) {}
  return address({ k: back.key }, back.hash);
}
