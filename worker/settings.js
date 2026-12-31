/* the tree's settings and deleting the tree. Owner only. */
import { reply } from './http.js';
import { ownTree } from './trees.js';

const tidy = v => String(v ?? '').trim().replace(/\s+/g, ' ');

/* { name, allowParents, home: a person's id, or null to leave it as it is } */
export async function setSettings(env, req, user) {
  const t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const b = await req.json().catch(() => null);
  const name = tidy(b?.name).slice(0, 80);
  if (!name) return reply(env, { error: 'Enter a name for the tree.' }, 400);
  if (typeof b.allowParents !== 'boolean') return reply(env, { error: 'Choose whether parents can be added.' }, 400);
  const home = b.home == null ? null : String(b.home);
  /* one statement, so nothing is saved if the home person is not in the tree */
  const r = await env.DB.prepare('UPDATE trees SET name = ?, description = COALESCE(?, description), allow_parents = ?, horoscope = COALESCE(?, horoscope), home = COALESCE(?, home) WHERE id = ? AND (? IS NULL OR EXISTS (SELECT 1 FROM people WHERE tree_id = ? AND id = ?))')
    .bind(name, b.description == null ? null : String(b.description).trim().slice(0, 500), b.allowParents ? 1 : 0, typeof b.horoscope === 'boolean' ? Number(b.horoscope) : null, home, t.id, home, t.id, home).run();
  return r.meta.changes ? reply(env, { ok: true }) : reply(env, { error: 'That person is not in the tree.' }, 400);
}

/* removes the tree and everything saved for it. The owner types the tree's name to confirm. */
export async function deleteTree(env, req, user) {
  const t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const b = await req.json().catch(() => null);
  if (tidy(b?.name) !== tidy(t.name)) return reply(env, { error: 'The name does not match. Nothing was deleted.' }, 400);
  /* a batch is one transaction: all of it goes, or none of it */
  await env.DB.batch(['people', 'links', 'edit_links', 'guest_links', 'changes', 'admins', 'usage', 'suspended', 'suggestions', 'shared'].map(table =>
    env.DB.prepare(`DELETE FROM ${table} WHERE tree_id = ?`).bind(t.id))
    .concat(env.DB.prepare('UPDATE prefs SET main = NULL WHERE main = ?').bind(t.id), env.DB.prepare('DELETE FROM trees WHERE id = ?').bind(t.id)));
  return reply(env, { ok: true });
}
