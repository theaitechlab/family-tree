/* the owner adds and removes a tree's admins, and sets their daily limits */
import { reply } from './http.js';
import { ownTree } from './trees.js';
import { maxDaily } from './limits.js';

const DAILY = ['adds_per_day', 'deletes_per_day'];

export async function getAdmins(env, req, user) {
  const t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const { results } = await env.DB.prepare('SELECT name, email FROM admins WHERE tree_id = ? ORDER BY name, email').bind(t.id).all();
  /* limits: this tree's own numbers (null means none). max: the website owner's. */
  const max = {};
  for (const k of DAILY) max[k] = await maxDaily(env, t, k);
  return reply(env, { admins: results, limits: Object.fromEntries(DAILY.map(k => [k, t[k] ?? null])), max });
}

export async function setAdmin(env, req, user) {
  const t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const b = await req.json().catch(() => null), email = String(b?.email || '').trim().toLowerCase();
  if (b?.action === 'limits') {
    for (const k of DAILY) {
      const max = await maxDaily(env, t, k);
      if (b[k] !== null && !(Number.isInteger(b[k]) && b[k] >= 0 && b[k] <= max)) return reply(env, { error: `Enter a number from 0 to ${max}, or leave it empty.` }, 400);
    }
    await env.DB.prepare('UPDATE trees SET adds_per_day = ?, deletes_per_day = ? WHERE id = ?').bind(b.adds_per_day, b.deletes_per_day, t.id).run();
  }
  else if (b?.action === 'remove') await env.DB.prepare('DELETE FROM admins WHERE tree_id = ? AND email = ?').bind(t.id, email).run();
  else {
    const name = String(b?.name || '').trim().slice(0, 60);
    if (!name) return reply(env, { error: 'Enter the admin’s name.' }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return reply(env, { error: 'Enter a Gmail address.' }, 400);
    if (email === t.owner) return reply(env, { error: 'You are already the owner.' }, 400);
    await env.DB.prepare('INSERT INTO admins (tree_id, email, name) VALUES (?, ?, ?) ON CONFLICT (tree_id, email) DO UPDATE SET name = excluded.name').bind(t.id, email, name).run();
  }
  return getAdmins(env, req, user);
}
