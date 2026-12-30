/* the owner adds and removes a tree's admins */
import { reply } from './http.js';
import { ownTree } from './trees.js';

export async function getAdmins(env, req, user) {
  const t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const { results } = await env.DB.prepare('SELECT email FROM admins WHERE tree_id = ? ORDER BY email').bind(t.id).all();
  return reply(env, { admins: results.map(r => r.email) });
}

export async function setAdmin(env, req, user) {
  const t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const b = await req.json().catch(() => null), email = String(b?.email || '').trim().toLowerCase();
  if (b?.action === 'remove') await env.DB.prepare('DELETE FROM admins WHERE tree_id = ? AND email = ?').bind(t.id, email).run();
  else {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return reply(env, { error: 'Enter a Gmail address.' }, 400);
    if (email === t.owner) return reply(env, { error: 'You are already the owner.' }, 400);
    await env.DB.prepare('INSERT OR IGNORE INTO admins (tree_id, email) VALUES (?, ?)').bind(t.id, email).run();
  }
  return getAdmins(env, req, user);
}
