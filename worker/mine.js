/* each account's shared trees, the tree used last and the chosen main tree */
import { reply } from './http.js';

const LIVE = `SELECT tree_id, token, 0 AS edit FROM (SELECT tree_id, token, exp FROM links) WHERE exp IS NULL OR exp > ?1
  UNION ALL SELECT tree_id, token, 1 FROM (SELECT tree_id, token, exp FROM edit_links) WHERE exp IS NULL OR exp > ?1`;
const OPEN = 'NOT EXISTS (SELECT 1 FROM suspended WHERE tree_id = t.id)';
const owns = (env, user, id) => env.DB.prepare('SELECT 1 AS y FROM trees t WHERE id = ? AND (owner = ? OR EXISTS (SELECT 1 FROM admins WHERE tree_id = t.id AND email = ?))')
  .bind(id, user.email, user.email).first();
const setPref = (env, user, column, id) => env.DB.prepare(`INSERT INTO prefs (email, ${column}) VALUES (?, ?) ON CONFLICT (email) DO UPDATE SET ${column} = excluded.${column}`)
  .bind(user.email, id).run();

export async function getMine(env, req, user) {
  const now = Date.now();
  /* a saved link works only while the tree's owner keeps that same link on */
  const { results: shared } = await env.DB.prepare(`SELECT t.id, t.name, s.token, EXISTS (SELECT 1 FROM (${LIVE}) l WHERE l.tree_id = t.id AND l.token = s.token) AND ${OPEN} AS ok
    FROM shared s JOIN trees t ON t.id = s.tree_id WHERE s.email = ?2 AND t.owner <> ?2 AND NOT EXISTS (SELECT 1 FROM admins WHERE tree_id = t.id AND email = ?2) ORDER BY s.added DESC`).bind(now, user.email).all();
  const p = await env.DB.prepare('SELECT main, last FROM prefs WHERE email = ?').bind(user.email).first();
  /* the home page: the main tree if one is set, otherwise the tree used last */
  const want = p?.main || p?.last || '';
  let open = null;
  if (want && await owns(env, user, want)) {
    if (await env.DB.prepare(`SELECT 1 AS y FROM trees t WHERE id = ? AND ${OPEN}`).bind(want).first()) open = { t: want };
  } else {
    const s = shared.find(x => x.id === want && x.ok);
    if (s) open = { k: s.token };
  }
  return reply(env, { shared: shared.map(s => ({ ...s, ok: !!s.ok })), main: p?.main || null, open });
}

/* save a shared link to this account */
export async function addShared(env, req, user) {
  const token = String((await req.json().catch(() => null))?.token || ''), now = Date.now();
  const l = await env.DB.prepare(`SELECT t.id, l.edit FROM (${LIVE}) l JOIN trees t ON t.id = l.tree_id WHERE l.token = ?2 AND ${OPEN}`).bind(now, token).first();
  if (!l) return reply(env, { error: 'This link no longer works. Ask the person who sent it for a new one.' }, 410);
  if (await owns(env, user, l.id)) return reply(env, { id: l.id, own: true });
  /* a view link never replaces a suggest-changes link that still works */
  const better = !l.edit && await env.DB.prepare('SELECT 1 AS y FROM shared s JOIN edit_links e ON e.tree_id = s.tree_id AND e.token = s.token WHERE s.email = ? AND s.tree_id = ? AND (e.exp IS NULL OR e.exp > ?)')
    .bind(user.email, l.id, now).first();
  if (!better) await env.DB.prepare('INSERT OR REPLACE INTO shared (email, tree_id, token, added) VALUES (?, ?, ?, ?)').bind(user.email, l.id, token, now).run();
  return reply(env, { id: l.id });
}

export async function removeShared(env, req, user) {
  const id = String((await req.json().catch(() => null))?.id || '');
  await env.DB.prepare('DELETE FROM shared WHERE email = ? AND tree_id = ?').bind(user.email, id).run();
  await env.DB.prepare('UPDATE prefs SET main = NULL WHERE email = ? AND main = ?').bind(user.email, id).run();
  return getMine(env, req, user);
}

export async function setLast(env, req, user) {
  await setPref(env, user, 'last', String((await req.json().catch(() => null))?.id || ''));
  return reply(env, { ok: true });
}

/* an empty id goes back to "the tree used last" */
export async function setMain(env, req, user) {
  await setPref(env, user, 'main', String((await req.json().catch(() => null))?.id || '') || null);
  return getMine(env, req, user);
}
