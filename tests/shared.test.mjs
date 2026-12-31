// run: node tests/shared.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import worker from '../worker/index.js';
import { tokenIn, address } from '../js/shared.js';

assert.equal(tokenIn('See https://x/tree.html?k=ab12#/p/1 today'), 'ab12');
assert.equal(tokenIn('hello'), '');
assert.equal(address({ t: '1' }, '#/p/x'), 'tree.html?t=1#/p/x');

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
const stmt = (q, a = []) => ({ bind: (...b) => stmt(q, b), first: async () => db.prepare(q).get(...a) ?? null,
  all: async () => ({ results: db.prepare(q).all(...a) }), run: async () => db.prepare(q).run(...a) });
const env = { DB: { prepare: stmt } };
for (const u of ['a', 'b']) {
  db.prepare('INSERT INTO users (email, name, created) VALUES (?, ?, 0)').run(u, u);
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(createHash('sha256').update(u).digest('hex'), u, Date.now() + 1e6);
}
for (const u of ['a', 'b']) db.prepare("INSERT INTO agreements VALUES (?, '1.0', 0)").run(u);
db.exec("INSERT INTO trees (id, owner, name, created) VALUES ('A', 'a', 'Tree A', 0), ('B', 'b', 'Tree B', 0); INSERT INTO links VALUES ('A', 'view', NULL)");
const call = async (who, path, body) => (await worker.fetch(new Request('https://w' + path, { method: body ? 'POST' : 'GET',
  headers: who ? { Authorization: 'Bearer ' + who } : {}, body: body && JSON.stringify(body) }), env)).json();

assert.ok((await call(null, '/mine')).error);
assert.ok((await call('b', '/mine/shared', { token: 'wrong' })).error);
await call('b', '/mine/shared', { token: 'view' });
assert.equal((await call('a', '/mine')).shared.length, 0);        /* private to each account */
await call('b', '/mine/last', { id: 'A' });
assert.deepEqual((await call('b', '/mine')).open, { k: 'view' });
await call('b', '/mine/main', { id: 'B' });
await call('b', '/mine/last', { id: 'A' });
assert.deepEqual((await call('b', '/mine')).open, { t: 'B' });    /* main tree wins over last used */
await call('b', '/mine/main', { id: 'A' });
db.exec('DELETE FROM links');
const dead = await call('b', '/mine');
assert.equal(dead.open, null);
assert.equal(dead.shared[0].ok, false);
assert.equal((await call('b', '/mine/remove', { id: 'A' })).main, null);
/* a main tree that is someone else's, with no saved link, never opens */
await call('b', '/mine/main', { id: 'A' });
assert.equal((await call('b', '/mine')).open, null);
console.log('All shared and main tree checks passed.');
