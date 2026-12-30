/* the owner adds and removes a tree's admins */
import { reply } from './http.js';
import { ownTree } from './trees.js';

export async function getAdmins(env, req, user) {
  const t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const { results } = await env.DB.prepare('SELECT name, email FROM admins WHERE tree_id = ? ORDER BY name, email').bind(t.id).all();
  return reply(env, { admins: results });
}

export async function setAdmin(env, req, user) {
  const t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const b = await req.json().catch(() => null), email = String(b?.email || '').trim().toLowerCase();
  if (b?.action === 'remove') await env.DB.prepare('DELETE FROM admins WHERE tree_id = ? AND email = ?').bind(t.id, email).run();
  else {
    const name = String(b?.name || '').trim().slice(0, 60);
    if (!name) return reply(env, { error: 'Enter the admin’s name.' }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return reply(env, { error: 'Enter a Gmail address.' }, 400);
    if (email === t.owner) return reply(env, { error: 'You are already the owner.' }, 400);
    await env.DB.prepare('INSERT INTO admins (tree_id, email, name) VALUES (?, ?, ?) ON CONFLICT (tree_id, email) DO UPDATE SET name = excluded.name').bind(t.id, email, name).run();
  }
  return getAdmins(env, req, user);
}
