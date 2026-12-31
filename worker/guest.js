/* the guest link: view only, always expires, never passed on by the app. The owner and admins manage it. */
import { reply } from './http.js';
import { myTree } from './trees.js';

const DAYS = [1, 7, 30];

export async function getGuest(env, req, user) {
  const t = await myTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  return reply(env, { link: await env.DB.prepare('SELECT token, exp FROM guest_links WHERE tree_id = ? AND exp > ?').bind(t.id, Date.now()).first() || null });
}

/* action: new (replaces any old guest link) or off */
export async function setGuest(env, req, user) {
  const t = await myTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const b = await req.json().catch(() => null);
  if (b?.action === 'off') await env.DB.prepare('DELETE FROM guest_links WHERE tree_id = ?').bind(t.id).run();
  else if (b?.action === 'new' && DAYS.includes(b.days)) {
    const token = Array.from(crypto.getRandomValues(new Uint8Array(24)), x => x.toString(16).padStart(2, '0')).join('');
    await env.DB.prepare('INSERT OR REPLACE INTO guest_links (tree_id, token, exp) VALUES (?, ?, ?)').bind(t.id, token, Date.now() + b.days * 86400000).run();
  } else return reply(env, { error: 'Choose how long the link should work.' }, 400);
  return getGuest(env, req, user);
}
