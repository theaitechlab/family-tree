/* review suggested changes: the owner and admins approve or reject them. Approval goes through the usual add and edit rules. */
import { reply } from './http.js';
import { myTree } from './trees.js';
import { addPerson } from './add.js';
import { editPerson } from './edit.js';
import { daily } from './daily.js';

const add = daily('add', 'adds_per_day', 'additions', addPerson);
const SAME = ['name', 'family', 'g', 'born', 'died', 'deceased', 'bio', 'parents', 'spouses'];
const key = s => String(s).trim().replace(/\s+/g, ' ').toLowerCase();

export async function getChanges(env, req, user) {
  const t = await myTree(env, user, req);
  if (!t) return reply(env, { error: 'Tree not found.' }, 404);
  const rows = await env.DB.prepare('SELECT * FROM changes WHERE tree_id = ? ORDER BY created').bind(t.id).all();
  const people = await env.DB.prepare('SELECT data FROM people WHERE tree_id = ?').bind(t.id).all();
  const all = new Map(people.results.map(r => JSON.parse(r.data)).map(p => [p.id, p]));
  return reply(env, { changes: rows.results.map(c => {
    const data = JSON.parse(c.data), before = JSON.parse(c.before), now = all.get(c.person) || null;
    const first = data.relation === 'parent' && now?.parents.length === 1 ? now.parents[0] : null;
    return {
      id: c.id, kind: c.kind, by: c.name, created: c.created, data, now,
      about: now?.name || before.name,
      other: all.get(data.other)?.name || null,
      changed: !!now && SAME.some(k => JSON.stringify(now[k]) !== JSON.stringify(before[k])),
      duplicate: c.kind === 'add' && [...all.values()].some(p => key(p.name) === key(data.name)),
      /* brothers and sisters who could share a new second parent */
      siblings: first ? [...all.values()].filter(p => p.id !== now.id && p.parents.length === 1 && p.parents[0] === first).map(p => ({ id: p.id, name: p.name })) : []
    };
  }) });
}

export async function reviewChange(env, req, user) {
  const no = (error, status = 400) => reply(env, { error }, status);
  const t = await myTree(env, user, req);
  if (!t) return no('Tree not found.', 404);
  const b = await req.json().catch(() => null);
  if (typeof b?.approve !== 'boolean') return no('Choose approve or reject.');
  /* taken off the list first, so two admins can't both approve it. It goes back if saving fails. */
  const c = await env.DB.prepare('DELETE FROM changes WHERE tree_id = ? AND id = ? RETURNING *').bind(t.id, String(b.id)).first();
  if (!c) return no('This change has already been reviewed.', 409);
  if (!b.approve) return reply(env, { ok: true });

  let res;
  try {
    const data = JSON.parse(c.data);
    const as = body => new Request(req.url, { method: 'POST', body: JSON.stringify(body) });
    if (c.kind === 'add') {
      res = await add(env, as({ ...data, to: c.person, share: b.share }), user);
    } else {
      const row = await env.DB.prepare('SELECT data FROM people WHERE tree_id = ? AND id = ?').bind(t.id, c.person).first();
      if (!row) res = no('This person was deleted. Reject this change.', 409);
      else {
        /* only the suggested fields replace what is stored now */
        const next = { ...JSON.parse(row.data), ...data, id: c.person };
        if (data.died != null && data.deceased === undefined) next.deceased = true;
        res = await editPerson(env, as(next), user);
      }
    }
  } finally {
    if (!res?.ok) await env.DB.prepare('INSERT INTO changes (id, tree_id, kind, person, data, before, name, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(c.id, c.tree_id, c.kind, c.person, c.data, c.before, c.name, c.created).run();
  }
  return res;
}
