/* run: node tests/review.test.mjs worker */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const dir = resolve(process.argv[2] || 'worker');
const load = f => import(pathToFileURL(dir + '/' + f));
const { getChanges, reviewChange } = await load('review.js'), { propose } = await load('changes.js');
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(dir + '/schema.sql', 'utf8'));
const stmt = (sql, a = []) => ({ bind: (...b) => stmt(sql, b), first: async () => db.prepare(sql).get(...a) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }) });
const env = { DB: { prepare: stmt, batch: async s => { const r = []; for (const x of s) r.push(await x.run()); return r; } }, SITE_ORIGIN: 'x' };
db.exec("INSERT INTO trees (id, owner, name, created) VALUES ('t', 'o', 'T', 0); INSERT INTO admins VALUES ('t', 'a', ''); INSERT INTO edit_links VALUES ('t', 'e', NULL)");
db.prepare("INSERT INTO people VALUES ('t', 'k', ?)").run(JSON.stringify({ id: 'k', name: 'K', g: 'm', born: 1950, died: null, deceased: false, bio: '', parents: [], spouses: [] }));
const person = () => JSON.parse(db.prepare("SELECT data FROM people WHERE id = 'k'").get().data);
const req = body => new Request('https://w/x?t=t', { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body) });
const send = (kind, data, relation) => propose(env, req({ token: 'e', by: 'S', person: 'k', kind, relation, data }));
const list = async () => (await (await getChanges(env, req(), { email: 'o' })).json()).changes;
const review = async (id, approve, email = 'o') => (await reviewChange(env, req({ id, approve }), { email })).status;

await send('edit', { name: 'K2' });
let [c] = await list();
assert.equal(person().name, 'K');
assert.equal(await review(c.id, true, 'stranger'), 404);
assert.equal(await review(c.id, true), 200);
assert.equal(person().name, 'K2');
assert.equal(person().born, 1950);
assert.equal(await review(c.id, true), 409);

await send('add', { name: 'Kid', g: 'f' }, 'child');
[c] = await list();
db.exec("UPDATE limits SET value = 0 WHERE name = 'adds_per_day'");
assert.equal(await review(c.id, true, 'a'), 429);
assert.equal((await list()).length, 1);
db.exec("UPDATE limits SET value = 5 WHERE name = 'adds_per_day'");
assert.equal(await review(c.id, true, 'a'), 200);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM people').get().n, 2);
assert.equal(db.prepare("SELECT n FROM usage WHERE email = 'a'").get().n, 1);

await send('add', { name: 'kid', g: 'f' }, 'child');
[c] = await list();
assert.equal(c.duplicate, true);
assert.equal(await review(c.id, false), 200);
assert.equal((await list()).length, 0);
console.log('Review checks passed.');

/* a second parent: the sender's ticked brothers and sisters are kept for the reviewer */
await send('add', { name: 'Dad', g: 'm' }, 'parent');
await propose(env, req({ token: 'e', by: 'S', person: 'k', kind: 'add', relation: 'parent', share: ['x', 5], data: { name: 'Mum', g: 'f' } }));
assert.deepEqual((await list()).find(c => c.data.name === 'Mum').data.share, ['x']);
console.log('Shared parent checks passed.');
