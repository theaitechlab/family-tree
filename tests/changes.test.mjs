/* run: node tests/changes.test.mjs worker */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const dir = resolve(process.argv[2] || 'worker');
const worker = (await import(pathToFileURL(dir + '/index.js'))).default;
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(dir + '/schema.sql', 'utf8'));
const stmt = (sql, a = []) => ({ bind: (...b) => stmt(sql, b), first: async () => db.prepare(sql).get(...a) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }) });
const env = { DB: { prepare: stmt }, SITE_ORIGIN: 'x' };
db.exec("INSERT INTO trees (id, owner, name, created) VALUES ('t', 'a', 'T', 0); INSERT INTO links VALUES ('t', 'v', NULL); INSERT INTO edit_links VALUES ('t', 'e', NULL)");
const person = JSON.stringify({ id: 'k', name: 'K', g: 'm', born: 1950, parents: [], spouses: [] });
db.prepare("INSERT INTO people VALUES ('t', 'k', ?)").run(person);
const call = async (path, body) => {
  const r = await worker.fetch(new Request('https://w' + path, { method: 'POST', body: JSON.stringify(body) }), env);
  return { status: r.status, ...await r.json() };
};
const send = (token, data = { name: 'New' }) => call('/propose', { token, by: 'S', person: 'k', kind: 'edit', data });
assert.equal((await send('v')).status, 410);
assert.equal((await send('e', {})).status, 400);
const view = await call('/view', { token: 'e' });
assert.equal(view.canSuggest, true);
assert.equal(view.viewToken, 'v');
assert.equal(view.people[0].born, undefined);
assert.equal((await call('/view', { token: 'v' })).canSuggest, false);
for (let i = 0; i < 10; i++) assert.equal((await send('e')).status, 200);
assert.equal((await send('e')).status, 429);
assert.equal(db.prepare('SELECT data FROM people').get().data, person);
console.log('Suggested change checks passed.');
