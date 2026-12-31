// run: node tests/shared.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import worker from '../worker/index.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
const stmt = (q, a = []) => ({ bind: (...b) => stmt(q, b), first: async () => db.prepare(q).get(...a) ?? null,
  all: async () => ({ results: db.prepare(q).all(...a) }), run: async () => db.prepare(q).run(...a) });
const env = { DB: { prepare: stmt } };
for (const u of ['a', 'b']) {
  db.prepare('INSERT INTO users (email, name, created) VALUES (?, ?, 0)').run(u, u);
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(createHash('sha256').update(u).digest('hex'), u, Date.now() + 1e6);
}
db.exec("INSERT INTO trees (id, owner, name, created) VALUES ('A', 'a', 'Tree A', 0), ('B', 'b', 'Tree B', 0); INSERT INTO links VALUES ('A', 'view', NULL)");
const call = async (who, path, body) => (await worker.fetch(new Request('https://w' + path, { method: body ? 'POST' : 'GET',
  headers: who ? { Authorization: 'Bearer ' + who } : {}, body: body && JSON.stringify(body) }), env)).json();

for (const u of ['a', 'b']) db.prepare("INSERT INTO agreements VALUES (?, '1.0', 0)").run(u);
db.exec("INSERT INTO admins (tree_id, email) VALUES ('A', 'b'); DELETE FROM admins; INSERT INTO people VALUES ('A', 'p', '{}')");
assert.ok((await call('b', '/tree/guest?t=A', { action: 'new', days: 7 })).error);        /* a stranger */
db.exec("INSERT INTO admins (tree_id, email) VALUES ('A', 'b')");
assert.ok((await call('b', '/tree/guest?t=A', { action: 'new', days: 0 })).error);        /* must expire */
const { link } = await call('b', '/tree/guest?t=A', { action: 'new', days: 7 });          /* an admin */
const seen = await call(null, '/view', { token: link.token });
assert.equal(seen.guest, true);
assert.equal(seen.viewToken, null);                                                       /* family link not leaked */
assert.ok((await call(null, '/suggest', { token: link.token, name: 'x', text: 'y' })).error);
assert.ok((await call('b', '/mine/shared', { token: link.token })).error);
db.exec('UPDATE guest_links SET exp = 1');
assert.ok((await call(null, '/view', { token: link.token })).error);
assert.ok((await call(null, '/view', { token: 'view' })).tree);                            /* family unaffected */
console.log('All guest link checks passed.');
