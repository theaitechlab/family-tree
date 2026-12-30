/* suggestions: anyone with a working view link can send one; the owner and admins read and remove them */
import { reply } from './http.js';
import { myTree } from './trees.js';

const WAITING = 50;   /* most unread suggestions one tree can hold */

export async function suggest(env, req) {
  const b = await req.json().catch(() => null);
  const t = await env.DB.prepare('SELECT t.id FROM (SELECT tree_id, token, exp, 0 AS edit FROM links UNION ALL SELECT tree_id, token, exp, 1 FROM edit_links) l JOIN trees t ON t.id = l.tree_id WHERE l.token = ? AND (l.exp IS NULL OR l.exp > ?) AND NOT EXISTS (SELECT 1 FROM suspended WHERE tree_id = t.id)')
    .bind(String(b?.token || ''), Date.now()).first();
  if (!t) return reply(env, { error: 'This link no longer works. Ask the person who sent it for a new one.' }, 410);
  const name = String(b.name || '').trim().slice(0, 60), text = String(b.text || '').trim().slice(0, 1000);
  if (!name || !text) return reply(env, { error: 'Enter your name and your suggestion.' }, 400);
  const r = await env.DB.prepare('INSERT INTO suggestions (id, tree_id, person, name, text, created) SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM suggestions WHERE tree_id = ?) < ?')
    .bind(crypto.randomUUID(), t.id, String(b.person || '').slice(0, 80), name, text, Date.now(), t.id, WAITING).run();
  return r.meta.changes ? reply(env, { ok: true }) : reply(env, { error: 'Too many suggestions are waiting. Please try again later.' }, 429);
}

export async function getSuggestions(env, req, user) {
  const t = await myTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const { results } = await env.DB.prepare('SELECT id, person, name, text FROM suggestions WHERE tree_id = ? ORDER BY created').bind(t.id).all();
  return reply(env, { suggestions: results });
}

export async function removeSuggestion(env, req, user) {
  const t = await myTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const b = await req.json().catch(() => null);
  await env.DB.prepare('DELETE FROM suggestions WHERE tree_id = ? AND id = ?').bind(t.id, String(b?.id)).run();
  return getSuggestions(env, req, user);
}
