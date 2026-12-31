/* the tree's share link: the owner manages it; anyone holding it can view */
import { reply } from './http.js';
import { ownTree } from './trees.js';

const DAYS = [7, 30, 365, 0];   /* 0 = never expires */
const DEAD = 'This link no longer works. Ask the person who sent it for a new one.';

export async function getShare(env, req, user) {
  const t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const get = table => env.DB.prepare(`SELECT token, exp FROM ${table} WHERE tree_id = ?`).bind(t.id).first();
  return reply(env, { link: await get('links') || null, editLink: await get('edit_links') || null });
}

/* action: new (replaces any old link), extend or off */
export async function setShare(env, req, user) {
  const t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const b = await req.json().catch(() => null), action = b?.action;
  const table = b?.kind === 'suggest' ? 'edit_links' : 'links';
  if (action === 'off') {
    await env.DB.prepare(`DELETE FROM ${table} WHERE tree_id = ?`).bind(t.id).run();
    return getShare(env, req, user);
  }
  if (!['new', 'extend'].includes(action) || !DAYS.includes(b.days)) return reply(env, { error: 'Choose how long the link should work.' }, 400);
  const exp = b.days ? Date.now() + b.days * 86400000 : null;
  if (action === 'new') {
    const token = Array.from(crypto.getRandomValues(new Uint8Array(24)), x => x.toString(16).padStart(2, '0')).join('');
    await env.DB.prepare(`INSERT OR REPLACE INTO ${table} (tree_id, token, exp) VALUES (?, ?, ?)`).bind(t.id, token, exp).run();
  } else await env.DB.prepare(`UPDATE ${table} SET exp = ? WHERE tree_id = ?`).bind(exp, t.id).run();
  return getShare(env, req, user);
}

/* no sign-in. Years and dates added are never sent to viewers. */
export async function viewTree(env, req) {
  const b = await req.json().catch(() => null);
  const t = await env.DB.prepare('SELECT t.id, t.name, t.home, t.allow_parents, l.edit, l.guest FROM (SELECT tree_id, token, exp, 0 AS edit, 0 AS guest FROM links UNION ALL SELECT tree_id, token, exp, 1, 0 FROM edit_links UNION ALL SELECT tree_id, token, exp, 0, 1 FROM guest_links) l JOIN trees t ON t.id = l.tree_id WHERE l.token = ? AND (l.exp IS NULL OR l.exp > ?) AND NOT EXISTS (SELECT 1 FROM suspended WHERE tree_id = t.id)')
    .bind(String(b?.token || ''), Date.now()).first();
  if (!t) return reply(env, { error: DEAD }, 410);
  const { results } = await env.DB.prepare("SELECT json_remove(data, '$.born', '$.died', '$.added', '$.bday', '$.bmonth', '$.btime', '$.bapprox', '$.bplace', '$.showBorn') AS data FROM people WHERE tree_id = ? ORDER BY json_extract(data, '$.born') IS NULL, json_extract(data, '$.born')").bind(t.id).all();
  /* IDs only, newest first: the dates stay on the server */
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const added = await env.DB.prepare("SELECT id FROM people WHERE tree_id = ? AND json_extract(data, '$.added') >= ? ORDER BY json_extract(data, '$.added') DESC, rowid DESC LIMIT 50").bind(t.id, since).all();
  /* so that "Share on WhatsApp" never passes on a link that can suggest changes */
  const view = !t.guest && await env.DB.prepare('SELECT token FROM links WHERE tree_id = ? AND (exp IS NULL OR exp > ?)').bind(t.id, Date.now()).first();
  return reply(env, { canSuggest: !!t.edit, guest: !!t.guest, allowParents: !!t.allow_parents, viewToken: view?.token || null, recent: added.results.map(r => r.id), tree: { id: t.id, name: t.name, home: t.home }, people: results.map(r => JSON.parse(r.data)) });
}
