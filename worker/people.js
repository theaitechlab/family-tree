/* import people from a data file into an empty tree, or replace everyone in a tree with the file. Owner only. */
import { birth, filled } from './birth.js';
import { names } from './names.js';
import { reply } from './http.js';
import { peopleLimit } from './limits.js';
import { ownTree } from './trees.js';

const LINKS = ['parents', 'spouses', 'birth', 'adoptedBy', 'ex'];
const year = v => Number.isInteger(v) && v >= 1000 && v <= new Date().getFullYear() ? v : null;

/* keeps known fields only. Photos are left out. Returns null if the file is not valid. */
export function clean(list) {
  if (!Array.isArray(list) || !list.length) return null;
  const ids = new Set(list.map(p => p?.id));
  if (ids.size !== list.length) return null;
  const out = [];
  for (const p of list) {
    if (typeof p?.id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(p.id)) return null;
    const name = String(p.name || '').trim().slice(0, 120);
    if (!name) return null;
    const x = { id: p.id, name, g: p.g === 'f' ? 'f' : 'm', born: year(p.born), died: year(p.died),
      deceased: p.deceased != null ? !!p.deceased : p.died != null, bio: String(p.bio || '').slice(0, 4000) };
    Object.assign(x, names(p));
    Object.assign(x, filled(birth(p, x.born, true).data || {}));
    for (const k of LINKS) {
      const l = p[k] ?? [];
      if (!Array.isArray(l) || l.some(i => !ids.has(i) || i === p.id)) return null;
      if (l.length || k === 'parents' || k === 'spouses') x[k] = l;
    }
    if (x.parents.length > 2) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.added)) x.added = p.added;
    out.push(x);
  }
  return out;
}

export async function importPeople(env, req, user) {
  const t = await ownTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const body = await req.json().catch(() => null);
  const people = clean(body?.people);
  if (!people) return reply(env, { error: 'This file is not a valid family tree file.' }, 400);
  const max = await peopleLimit(env, t);
  if (people.length > max) return reply(env, { error: `The file has ${people.length} people. The limit for this tree is ${max}. The tree owner can ask for a higher limit with “Contact us” on the “My trees” page.` }, 409);
  if (body.replace === true) return replacePeople(env, t, people, body.name);
  const r = await env.DB.prepare("INSERT INTO people (tree_id, id, data) SELECT ?, json_extract(value, '$.id'), value FROM json_each(?) WHERE NOT EXISTS (SELECT 1 FROM people WHERE tree_id = ?) AND EXISTS (SELECT 1 FROM trees WHERE id = ?)")
    .bind(t.id, JSON.stringify(people), t.id, t.id).run();
  return r.meta.changes ? reply(env, { ok: true }) : reply(env, { error: 'This tree already has people.' }, 409);
}

/* the owner types the tree's name to confirm. The file has already been checked. */
async function replacePeople(env, t, people, name) {
  const tidy = v => String(v ?? '').trim().replace(/\s+/g, ' ');
  if (tidy(name) !== tidy(t.name)) return reply(env, { error: 'The name does not match. Nothing was changed.' }, 400);
  /* a batch is one transaction: the old people stay unless all the new ones are saved */
  await env.DB.batch([
    env.DB.prepare('DELETE FROM people WHERE tree_id = ?').bind(t.id),
    env.DB.prepare("INSERT INTO people (tree_id, id, data) SELECT ?, json_extract(value, '$.id'), value FROM json_each(?) WHERE EXISTS (SELECT 1 FROM trees WHERE id = ?)").bind(t.id, JSON.stringify(people), t.id),
    env.DB.prepare('DELETE FROM changes WHERE tree_id = ?').bind(t.id),
    /* forget the home person if they are not in the file */
    env.DB.prepare('UPDATE trees SET home = NULL WHERE id = ? AND NOT EXISTS (SELECT 1 FROM people WHERE tree_id = trees.id AND id = trees.home)').bind(t.id)
  ]);
  return reply(env, { ok: true });
}
