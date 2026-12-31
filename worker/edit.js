/* edit, delete and link people already in the tree. Owner only: every query is limited to the signed-in user's own tree. */
import { birth } from './birth.js';
import { names } from './names.js';
import { reply } from './http.js';
import { myTree } from './trees.js';
import { badYear, older } from './add.js';

const LISTS = ['parents', 'spouses', 'birth', 'adoptedBy', 'ex'];
const AGE = 'The dates look wrong: a parent can’t be younger than their child.';
const STALE = 'The tree has changed. Reload and try again.';
/* the links, genders and birth years of the whole tree. A write is skipped if these changed after they were checked. */
const SIG = `(SELECT json_group_array(s) FROM (SELECT json_array(id, json_extract(data, '$.g', '$.born', '$.parents', '$.spouses', '$.birth', '$.adoptedBy', '$.ex')) AS s FROM people WHERE tree_id = ? ORDER BY id))`;

const has = (p, list, id) => !!p[list]?.includes(id);
const up = p => [...p.parents, ...(p.birth || [])];
const partners = p => [...p.spouses, ...(p.ex || [])];
const isAncestor = (all, a, p, seen = new Set()) => up(p).some(i => i === a || (!seen.has(i) && seen.add(i) && all.has(i) && isAncestor(all, a, all.get(i), seen)));

/* number of separate groups of connected people */
function groups(all) {
  const root = new Map([...all.keys()].map(i => [i, i]));
  const find = i => root.get(i) === i ? i : find(root.get(i));
  for (const p of all.values())
    for (const i of [...up(p), ...partners(p)]) if (all.has(i)) root.set(find(i), find(p.id));
  return new Set([...all.keys()].map(find)).size;
}

async function open(env, req, user) {
  const no = (error, status = 400) => reply(env, { error }, status);
  const t = await myTree(env, user, req);
  if (!t) return { error: no('Tree not found.', 404) };
  const b = await req.json().catch(() => null);
  const { sig } = await env.DB.prepare(`SELECT ${SIG} AS sig`).bind(t.id).first();
  const { results } = await env.DB.prepare('SELECT data FROM people WHERE tree_id = ?').bind(t.id).all();
  const all = new Map(results.map(r => JSON.parse(r.data)).map(p => [p.id, p]));
  return { t, b, sig, all, no };
}

/* writes only the link lists of the changed people */
function saveLinks(env, t, changed, extra, args) {
  const patch = JSON.stringify(Object.fromEntries([...changed].map(p =>
    [p.id, Object.fromEntries(LISTS.filter(k => p[k]).map(k => [k, p[k]]))])));
  return env.DB.prepare(`UPDATE people SET data = json_patch(data, (SELECT value FROM json_each(?) WHERE key = people.id)) WHERE tree_id = ? AND id IN (SELECT key FROM json_each(?)) AND ${extra}`)
    .bind(patch, t.id, patch, ...args);
}

export async function editPerson(env, req, user) {
  const { error, t, b, sig, all, no } = await open(env, req, user);
  if (error) return error;
  const p = all.get(String(b?.id));
  if (!p) return no('That person is not in the tree.', 404);
  const who = names(b), name = who.name;
  if (!name) return no('Enter a name.');
  if (b.g !== 'm' && b.g !== 'f') return no('Choose male or female.');
  const born = b.born ?? null, deceased = b.deceased === true, died = deceased ? b.died ?? null : null;
  if (badYear(born) || badYear(died)) return no('Enter the year as four digits, not in the future, or leave it empty.');
  /* only what was changed is checked, so older entries can still be edited */
  const newBorn = born !== (p.born ?? null), newDied = died !== (p.died ?? null);
  if ((newBorn || newDied) && born != null && died != null && died < born) return no('The year of death can’t be before the year of birth.');
  const extra = birth(b, born, !!t.horoscope);
  if (extra.error) return no(extra.error);
  const others = [...all.values()].filter(o => o.id !== p.id);
  if (newBorn) {
    const me = { born };
    if (up(p).some(i => all.has(i) && !older(all.get(i), me)) || others.some(c => up(c).includes(p.id) && !older(me, c))) return no(AGE);
  }
  if (b.g !== p.g) {
    const pair = new Set(partners(p));
    for (const c of others) for (const l of [c.parents, c.birth || []]) if (l.includes(p.id)) l.forEach(i => pair.add(i));
    pair.delete(p.id);
    if ([...pair].some(i => all.get(i)?.g === b.g)) return no('A husband and wife, or two parents, must be a man and a woman. Check the gender.');
  }
  const r = await env.DB.prepare(`UPDATE people SET data = json_patch(json_set(data, '$.name', ?, '$.first', ?, '$.family', ?, '$.inName', json(?), '$.g', ?, '$.born', json(?), '$.died', json(?), '$.deceased', json(?), '$.bio', ?), ?) WHERE tree_id = ? AND id = ? AND ${SIG} = ?`)
    .bind(name, who.first ?? null, who.family ?? null, JSON.stringify(who.inName ?? null), b.g, JSON.stringify(born), JSON.stringify(died), String(deceased), String(b.bio || '').trim().slice(0, 4000), JSON.stringify(extra.data), t.id, p.id, t.id, sig).run();
  return r.meta.changes ? reply(env, { ok: true }) : no(STALE, 409);
}

export async function deletePerson(env, req, user) {
  const { error, t, b, sig, all, no } = await open(env, req, user);
  if (error) return error;
  const p = all.get(String(b?.id));
  if (!p) return no('That person is not in the tree.', 404);
  const kids = [...all.values()].filter(c => up(c).includes(p.id));
  if (kids.length) return no(`${p.name} can’t be deleted because they have children: ${kids.map(c => c.name).join(', ')}.`, 409);
  const before = groups(all);
  all.delete(p.id);
  const changed = [];
  for (const o of all.values()) {
    if (!LISTS.some(k => has(o, k, p.id))) continue;
    for (const k of LISTS) if (o[k]) o[k] = o[k].filter(i => i !== p.id);
    changed.push(o);
  }
  if (groups(all) > before) return no(`${p.name} can’t be deleted. Someone would be cut off from the rest of the tree.`, 409);
  const gone = 'NOT EXISTS (SELECT 1 FROM people WHERE tree_id = ? AND id = ?)';
  const [first] = await env.DB.batch([
    env.DB.prepare(`DELETE FROM people WHERE tree_id = ? AND id = ? AND ${SIG} = ?`).bind(t.id, p.id, t.id, sig),
    saveLinks(env, t, changed, gone, [t.id, p.id]),
    env.DB.prepare(`UPDATE trees SET home = NULL WHERE id = ? AND home = ? AND ${gone}`).bind(t.id, p.id, t.id, p.id)
  ]);
  return first.meta.changes ? reply(env, { ok: true }) : no(STALE, 409);
}

/* relation says what the chosen people become to "to": spouse, child or parent */
export async function linkPeople(env, req, user) {
  const { error, t, b, sig, all, no } = await open(env, req, user);
  if (error) return error;
  const rel = b?.relation, ids = [...new Set(Array.isArray(b?.ids) ? b.ids : [])];
  if (!['spouse', 'child', 'parent'].includes(rel) || !ids.length || (rel !== 'child' && ids.length > 1)) return no('Choose who to link.');
  const to = all.get(String(b.to));
  if (!to || ids.some(i => !all.has(i))) return no('That person is not in the tree.', 404);
  if (ids.includes(to.id)) return no('Choose two different people.');
  const changed = new Set();
  for (const o of ids.map(i => all.get(i))) {
    if (rel === 'spouse') {
      if (to.g === o.g) return no('A husband and wife must be a man and a woman.');
      if (has(to, 'spouses', o.id)) return no('They are already husband and wife.', 409);
      if (isAncestor(all, to.id, o) || isAncestor(all, o.id, to) || up(to).some(i => up(o).includes(i)))
        return no('A parent and child, or a brother and sister, can’t be husband and wife.');
      for (const [x, y] of [[to, o], [o, to]]) {
        x.spouses.push(y.id);
        if (x.ex) x.ex = x.ex.filter(i => i !== y.id);
        changed.add(x);
      }
    } else {
      const parent = rel === 'child' ? to : o, child = rel === 'child' ? o : to;
      if (up(child).includes(parent.id)) return no(`${parent.name} is already a parent of ${child.name}.`, 409);
      if (child.parents.length >= 2) return no(child.name + ' already has two parents.', 409);
      if (isAncestor(all, child.id, parent) || partners(parent).includes(child.id)) return no(`${parent.name} can’t be a parent of ${child.name}. Check how they are already linked.`);
      const first = all.get(child.parents[0]);
      if (first && first.g === parent.g) return no(`${child.name} already has a ${parent.g === 'm' ? 'father' : 'mother'}.`, 409);
      if (first && !partners(parent).includes(first.id)) return no(`Link ${parent.name} and ${first.name} as husband and wife first.`, 409);
      if (!older(parent, child)) return no(AGE);
      child.parents.push(parent.id);
      changed.add(child);
    }
  }
  const r = await saveLinks(env, t, changed, `${SIG} = ?`, [t.id, sig]).run();
  return r.meta.changes ? reply(env, { ok: true }) : no(STALE, 409);
}
