/* create and read a tree; set its home person. Owner only. */
import { reply } from './http.js';
import { treeLimit } from './limits.js';

/* the tree named in the address (?t=), only if this user owns or helps run it and it is not suspended. Every tree request goes through this or ownTree. */
export const myTree = (env, user, req) =>
  env.DB.prepare('SELECT *, owner = ? AS is_owner FROM trees WHERE id = ? AND (owner = ? OR EXISTS (SELECT 1 FROM admins WHERE tree_id = trees.id AND email = ?)) AND NOT EXISTS (SELECT 1 FROM suspended WHERE tree_id = trees.id)')
    .bind(user.email, new URL(req.url).searchParams.get('t') || '', user.email, user.email).first();
/* for things only the owner may do */
export const ownTree = async (env, user, req) => {
  const t = await myTree(env, user, req);
  return t?.is_owner ? t : null;
};

/* the trees this user owns, and whether they may create another */
export async function listTrees(env, req, user) {
  const { results } = await env.DB.prepare('SELECT id, name, description, (SELECT COUNT(*) FROM people WHERE tree_id = trees.id) AS people, owner = ? AS owned, EXISTS (SELECT 1 FROM suspended WHERE tree_id = trees.id) AS suspended FROM trees WHERE owner = ? OR id IN (SELECT tree_id FROM admins WHERE email = ?) ORDER BY created').bind(user.email, user.email, user.email).all();
  /* a suspended tree still counts towards the limit, but nothing inside it is shown */
  const trees = results.map(t => ({ ...t, suspended: !!t.suspended, people: t.suspended ? null : t.people, description: t.suspended ? '' : t.description }));
  return reply(env, { trees, canCreate: user.role !== 'owner' && results.filter(t => t.owned).length < await treeLimit(env, user.email) });
}

export async function getTree(env, req, user) {
  const t = await myTree(env, user, req);
  if (!t) return reply(env, { tree: null });
  const { results } = await env.DB.prepare('SELECT data FROM people WHERE tree_id = ? ORDER BY rowid').bind(t.id).all();
  return reply(env, {
    tree: { id: t.id, name: t.name, description: t.description, home: t.home, allowParents: !!t.allow_parents, owner: !!t.is_owner, horoscope: !!t.horoscope },
    people: results.map(r => JSON.parse(r.data))
  });
}

export async function createTree(env, req, user) {
  if (user.role === 'owner') return reply(env, { error: 'The website owner does not create trees.' }, 403);
  const body = await req.json().catch(() => null);
  const name = String(body?.name || '').trim().slice(0, 80);
  if (!name) return reply(env, { error: 'Enter a name for the tree.' }, 400);
  const id = crypto.randomUUID();
  const r = await env.DB.prepare('INSERT INTO trees (id, owner, name, description, allow_parents, created) SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM trees WHERE owner = ?) < ?')
    .bind(id, user.email, name, String(body.description || '').trim().slice(0, 500), body.allowParents === false ? 0 : 1, Date.now(), user.email, await treeLimit(env, user.email)).run();
  return r.meta.changes ? reply(env, { ok: true, id }) : reply(env, { error: 'You have reached your limit of trees.' }, 409);
}

export async function setHome(env, req, user) {
  const body = await req.json().catch(() => null), t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Not found.' }, 404);
  const r = await env.DB.prepare('UPDATE trees SET home = ? WHERE id = ? AND EXISTS (SELECT 1 FROM people WHERE tree_id = ? AND id = ?)')
    .bind(String(body?.id), t.id, t.id, String(body?.id)).run();
  return r.meta.changes ? reply(env, { ok: true }) : reply(env, { error: 'That person is not in the tree.' }, 400);
}
