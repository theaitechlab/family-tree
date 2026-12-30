/* the website owner page: default limits, every tree's limit, suspending. index.js lets only the website owner reach these.
   Nothing here reads who is in a tree. */
import { reply } from './http.js';

/* name: lowest allowed value */
const LIMITS = { trees_per_account: 0, people_per_tree: 1, adds_per_day: 0, deletes_per_day: 0 };
const MAX = 100000;
const whole = (v, min) => Number.isInteger(v) && v >= min && v <= MAX;

export async function getOwner(env) {
  const limits = await env.DB.prepare('SELECT name, value FROM limits').all();
  const trees = await env.DB.prepare('SELECT id, name, owner AS email, people_limit AS peopleLimit, adds_max AS addsMax, deletes_max AS deletesMax, (SELECT tree_limit FROM users WHERE email = trees.owner) AS treeLimit, (SELECT COUNT(*) FROM people WHERE tree_id = trees.id) AS people, EXISTS (SELECT 1 FROM suspended WHERE tree_id = trees.id) AS suspended FROM trees ORDER BY created').all();
  return reply(env, {
    limits: Object.fromEntries(limits.results.map(r => [r.name, r.value])),
    trees: trees.results.map(t => ({ ...t, suspended: !!t.suspended }))
  });
}

export async function setLimits(env, req) {
  const b = await req.json().catch(() => null);
  if (!Object.entries(LIMITS).every(([name, min]) => whole(b?.[name], min)))
    return reply(env, { error: `Enter whole numbers up to ${MAX}. People per tree must be at least 1.` }, 400);
  await env.DB.batch(Object.keys(LIMITS).map(name =>
    env.DB.prepare('INSERT INTO limits (name, value) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET value = excluded.value').bind(name, b[name])));
  return getOwner(env);
}

/* { id, peopleLimit }, { id, treeLimit }, { id, addsMax, deletesMax } (a number, or null for the default)
   or { id, suspended: true or false } */
export async function setOwnerTree(env, req) {
  const b = await req.json().catch(() => null), id = String(b?.id || '');
  if (!await env.DB.prepare('SELECT id FROM trees WHERE id = ?').bind(id).first()) return reply(env, { error: 'Tree not found.' }, 404);
  if (b.treeLimit === null || whole(b.treeLimit, 0)) {
    /* belongs to the tree's owner, so it covers all their trees */
    await env.DB.prepare('UPDATE users SET tree_limit = ? WHERE email = (SELECT owner FROM trees WHERE id = ?)').bind(b.treeLimit, id).run();
  } else if (typeof b.suspended === 'boolean') {
    await env.DB.prepare(b.suspended ? 'INSERT OR IGNORE INTO suspended (tree_id) VALUES (?)' : 'DELETE FROM suspended WHERE tree_id = ?').bind(id).run();
  } else if ([b.addsMax, b.deletesMax].every(v => v === null || whole(v, 0))) {
    await env.DB.prepare('UPDATE trees SET adds_max = ?, deletes_max = ? WHERE id = ?').bind(b.addsMax, b.deletesMax, id).run();
  } else if (b.peopleLimit === null || whole(b.peopleLimit, 1)) {
    await env.DB.prepare('UPDATE trees SET people_limit = ? WHERE id = ?').bind(b.peopleLimit, id).run();
  } else return reply(env, { error: `Enter a whole number from 1 to ${MAX}, or leave it empty.` }, 400);
  return getOwner(env);
}
