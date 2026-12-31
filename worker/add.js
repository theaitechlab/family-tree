/* add one person: yourself, a spouse, a son or daughter, or a parent. Owner only. */
import { birth, filled } from './birth.js';
import { names } from './names.js';
import { reply } from './http.js';
import { peopleLimit } from './limits.js';
import { myTree } from './trees.js';

const THIS_YEAR = () => new Date().getFullYear();
export const badYear = v => v != null && !(Number.isInteger(v) && v >= 1000 && v <= THIS_YEAR());
export const older = (parent, child) => parent.born == null || child.born == null || parent.born <= child.born;

export async function addPerson(env, req, user) {
  const no = (error, status = 400) => reply(env, { error }, status);
  const t = await myTree(env, user, req);
  if (!t) return no('Tree not found.', 404);
  const b = await req.json().catch(() => null);
  const rel = b?.relation;
  if (!['self', 'spouse', 'child', 'parent'].includes(rel)) return no('Choose who to add.');
  if (rel === 'parent' && !t.allow_parents) return no('Adding parents is turned off for this tree.', 403);

  const who = names(b), name = who.name;
  if (!name) return no('Enter a name.');
  if (b.g !== 'm' && b.g !== 'f') return no('Choose male or female.');
  const born = b.born ?? null, deceased = b.deceased === true, died = deceased ? b.died ?? null : null;
  if (badYear(born) || badYear(died)) return no('Enter the year as four digits, not in the future, or leave it empty.');
  if (born != null && died != null && died < born) return no('The year of death can’t be before the year of birth.');
  const extra = birth(b, born, !!t.horoscope);
  if (extra.error) return no(extra.error);
  const p = { id: crypto.randomUUID(), ...filled(extra.data), ...who, g: b.g, born, died, deceased, bio: String(b.bio || '').trim().slice(0, 4000),
    parents: [], spouses: [], added: new Date().toISOString().slice(0, 10) };

  const get = async id => {
    const row = await env.DB.prepare('SELECT data FROM people WHERE tree_id = ? AND id = ?').bind(t.id, String(id)).first();
    return row ? JSON.parse(row.data) : null;
  };
  const to = rel === 'self' ? null : await get(b.to);
  if (rel !== 'self' && !to) return no('That person is not in the tree.', 404);

  const links = [];        /* [person id, list, id to add] */
  let parentsBefore = null;
  const AGE = 'The dates look wrong: a parent can’t be younger than their child.';

  if (rel === 'spouse') {
    if (to.g === p.g) return no('A husband and wife must be a man and a woman.');
    p.spouses = [to.id];
    links.push([to.id, 'spouses', p.id]);
  }
  if (rel === 'child') {
    const parents = [to];
    if (b.other) {
      const o = [...to.spouses, ...(to.ex || [])].includes(b.other) ? await get(b.other) : null;
      if (!o || o.g === to.g) return no('The other parent must be a husband or wife of ' + to.name + '.');
      parents.push(o);
    }
    if (!parents.every(x => older(x, p))) return no(AGE);
    p.parents = parents.map(x => x.id);
  }
  if (rel === 'parent') {
    if (to.parents.length >= 2) return no(to.name + ' already has two parents.', 409);
    const first = to.parents.length ? await get(to.parents[0]) : null;
    if (first && first.g === p.g) return no(to.name + ' already has a ' + (p.g === 'm' ? 'father.' : 'mother.'), 409);
    const share = [...new Set(Array.isArray(b.share) ? b.share : [])].filter(id => id !== to.id);
    const kids = [to];
    for (const id of share) {
      const s = await get(id);
      if (!s || !first || !s.parents.includes(first.id) || s.parents.length >= 2) return no('Check the brothers and sisters you ticked.');
      kids.push(s);
    }
    if (!kids.every(k => older(p, k))) return no(AGE);
    for (const k of kids) links.push([k.id, 'parents', p.id]);
    if (first) {          /* father and mother are husband and wife */
      p.spouses = [first.id];
      links.push([first.id, 'spouses', p.id]);
    }
    parentsBefore = to.parents.length;
  }

  /* the limit is checked inside the insert, so two quick saves can't both slip past it */
  const max = rel === 'self' ? 1 : await peopleLimit(env, t);
  let sql = 'INSERT INTO people (tree_id, id, data) SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM people WHERE tree_id = ?) < ? AND EXISTS (SELECT 1 FROM trees WHERE id = ?)';
  const args = [t.id, p.id, JSON.stringify(p), t.id, max, t.id];
  if (parentsBefore != null) {
    sql += " AND (SELECT json_array_length(data, '$.parents') FROM people WHERE tree_id = ? AND id = ?) = ?";
    args.push(t.id, to.id, parentsBefore);
  }
  const saved = 'EXISTS (SELECT 1 FROM people WHERE tree_id = ? AND id = ?)';
  const steps = [env.DB.prepare(sql).bind(...args)];
  for (const [id, list, add] of links) {
    steps.push(env.DB.prepare(`UPDATE people SET data = json_set(data, '$.${list}[#]', ?) WHERE tree_id = ? AND id = ? AND ${saved}`)
      .bind(add, t.id, id, t.id, p.id));
  }
  if (rel === 'self') steps.push(env.DB.prepare(`UPDATE trees SET home = ? WHERE id = ? AND ${saved}`).bind(p.id, t.id, t.id, p.id));
  const [first] = await env.DB.batch(steps);
  if (first.meta.changes) return reply(env, { ok: true, id: p.id });
  if (rel === 'self') return no('This tree already has people.', 409);
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM people WHERE tree_id = ?').bind(t.id).first();
  return no(n >= max ? `This tree has reached its limit of ${max} people. The tree owner can ask for a higher limit with “Contact us” on the “My trees” page.` : 'The tree has changed. Reload and try again.', 409);
}
