/* run: node tests/test.mjs <folder with the Worker files>  (Node 22.5 or newer) */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const dir = resolve(process.argv[2] || '.');
const worker = (await import(pathToFileURL(dir + '/index.js'))).default;
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(dir + '/schema.sql', 'utf8'));
const stmt = (sql, a = []) => ({
  bind: (...b) => stmt(sql, b),
  first: async () => db.prepare(sql).get(...a) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...a) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } })
});
/* like D1, a batch is one transaction */
const batch = async list => {
  db.exec('BEGIN');
  try { const out = []; for (const s of list) out.push(await s.run()); db.exec('COMMIT'); return out; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
};
const env = { DB: { prepare: stmt, batch }, SITE_ORIGIN: 'x' };
for (const u of ['a', 'b']) {
  db.prepare('INSERT INTO users (email, name, created) VALUES (?, ?, 0)').run(u, u);
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(createHash('sha256').update(u).digest('hex'), u, Date.now() + 1e6);
}
for (const u of ['a', 'b']) db.prepare("INSERT INTO agreements VALUES (?, '1.0', 0)").run(u);
env.OWNER_EMAIL = 'boss';
db.prepare("INSERT INTO users (email, name, created) VALUES ('boss', 'boss', 0)").run();
db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(createHash('sha256').update('boss').digest('hex'), 'boss', Date.now() + 1e6);
const call = async (who, path, body) => {
  /* unless the test names a tree, use the caller's own */
  if (/^\/tree(\/|$)/.test(path) && !path.includes('?')) {
    const own = who && db.prepare('SELECT id FROM trees WHERE owner = ?').get(who);
    if (own) path += '?t=' + own.id;
  }
  const r = await worker.fetch(new Request('https://w' + path, { method: body ? 'POST' : 'GET',
    headers: who ? { Authorization: 'Bearer ' + who } : {}, body: body && JSON.stringify(body) }), env);
  return { status: r.status, ...await r.json() };
};
const people = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'Test ' + i, photo: 'x', parents: i ? ['p0'] : [] }));

for (const [path, body] of [['/tree'], ['/tree', { name: 'n' }], ['/tree/import', { people: people(1) }], ['/tree/home', { id: 'p0' }]])
  assert.equal((await call(null, path, body)).status, 401);
assert.equal((await call('a', '/tree', { name: 'A', allowParents: false })).status, 200);
assert.equal((await call('a', '/tree', { name: 'A2' })).status, 409);
assert.equal((await call('a', '/tree/import', { people: people(101) })).status, 409);
assert.equal((await call('a', '/tree/import', { people: [{ id: '"><x', name: 'n' }] })).status, 400);
assert.equal((await call('a', '/tree/import', { people: [{ id: 'a', name: 'n', parents: ['zz'] }] })).status, 400);
assert.equal((await call('a', '/tree/import', { people: people(3) })).status, 200);
assert.equal((await call('a', '/tree/import', { people: people(3) })).status, 409);
const a = await call('a', '/tree');
assert.equal(a.people.length, 3);
assert.equal(a.tree.allowParents, false);
assert.ok(!('photo' in a.people[0]));
assert.equal((await call('b', '/tree')).tree, null);
assert.equal((await call('b', '/tree/home', { id: 'p1' })).status, 404);
assert.equal((await call('b', '/tree/import', { people: people(1) })).status, 404);
assert.equal((await call('a', '/tree/home', { id: 'p1' })).status, 200);

/* adding people */
const add = (who, body) => call(who, '/tree/person', body);
const man = { name: 'Man', g: 'm' }, woman = { name: 'Woman', g: 'f' };
assert.equal((await add(null, { relation: 'self', ...man })).status, 401);
assert.equal((await add('b', { relation: 'child', to: 'p0', ...man })).status, 404);   /* someone else's tree */
assert.equal((await add('a', { relation: 'self', ...man })).status, 409);              /* tree has people */
assert.equal((await add('a', { relation: 'parent', to: 'p0', ...man })).status, 403);  /* parents off */
assert.equal((await add('a', { relation: 'child', to: 'zz', ...man })).status, 404);
const count = async who => (await call(who, '/tree')).people.length;
assert.equal(await count('a'), 3);

assert.equal((await call('b', '/tree', { name: 'B' })).status, 200);
const self = await add('b', { relation: 'self', ...man, born: 1980 });
assert.equal(self.status, 200);
assert.equal((await call('b', '/tree')).tree.home, self.id);
assert.equal((await add('a', { relation: 'spouse', to: self.id, ...woman })).status, 404);
assert.equal((await add('b', { relation: 'spouse', to: self.id, ...man })).status, 400);
const wife = await add('b', { relation: 'spouse', to: self.id, ...woman });
assert.equal((await add('b', { relation: 'child', to: self.id, other: 'p0', ...man })).status, 400);
assert.equal((await add('b', { relation: 'child', to: self.id, ...man, born: 1970 })).status, 400);
assert.equal((await add('b', { relation: 'child', to: self.id, ...man, born: 'x' })).status, 400);
const son = await add('b', { relation: 'child', to: self.id, other: wife.id, ...man });
const dau = await add('b', { relation: 'child', to: self.id, ...woman });
const dad = await add('b', { relation: 'parent', to: self.id, ...man, born: 1950 });
const sis = await add('b', { relation: 'child', to: dad.id, ...woman });
assert.equal((await add('b', { relation: 'parent', to: self.id, ...man })).status, 409);
assert.equal((await add('b', { relation: 'parent', to: self.id, ...woman, share: [son.id] })).status, 400);
const mum = await add('b', { relation: 'parent', to: self.id, ...woman, share: [sis.id] });
assert.equal((await add('b', { relation: 'parent', to: self.id, ...woman })).status, 409);
const got = Object.fromEntries((await call('b', '/tree')).people.map(p => [p.id, p]));
assert.deepEqual(got[self.id].spouses, [wife.id]);
assert.deepEqual(got[wife.id].spouses, [self.id]);
assert.deepEqual(got[son.id].parents, [self.id, wife.id]);
assert.deepEqual(got[dau.id].parents, [self.id]);
assert.deepEqual(got[self.id].parents, [dad.id, mum.id]);
assert.deepEqual(got[sis.id].parents, [dad.id, mum.id]);
assert.deepEqual(got[dad.id].spouses, [mum.id]);
assert.deepEqual(got[mum.id].spouses, [dad.id]);

db.prepare("UPDATE trees SET people_limit = ? WHERE owner = 'b'").run(Object.keys(got).length);
const full = await add('b', { relation: 'spouse', to: son.id, ...woman });
assert.equal(full.status, 409);
assert.match(full.error, /limit of \d+ people.*Contact us/);
assert.deepEqual((await call('b', '/tree')).people.find(p => p.id === son.id).spouses, []);   /* no half-saved link */
/* editing, linking and deleting */
const edit = (who, body) => call(who, '/tree/person/edit', body);
const del = (who, id) => call(who, '/tree/person/delete', { id });
const link = (who, relation, to, ...ids) => call(who, '/tree/link', { relation, to, ids });
const by = async () => Object.fromEntries((await call('b', '/tree')).people.map(p => [p.id, p]));
db.prepare("UPDATE trees SET people_limit = 100 WHERE owner = 'b'").run();
assert.equal((await edit(null, { id: son.id, ...man })).status, 401);
assert.equal((await del(null, son.id)).status, 401);
assert.equal((await link(null, 'spouse', son.id, dau.id)).status, 401);
assert.equal((await edit('a', { id: son.id, ...man })).status, 404);   /* someone else's tree */
assert.equal((await del('a', son.id)).status, 404);
assert.equal((await link('a', 'child', self.id, son.id)).status, 404);
assert.equal((await edit('b', { id: son.id, name: 'Renamed', g: 'm', born: 2001, deceased: true, died: 2020 })).status, 200);
let now = await by();
assert.deepEqual([now[son.id].name, now[son.id].born, now[son.id].died, now[son.id].deceased], ['Renamed', 2001, 2020, true]);
assert.deepEqual(now[son.id].parents, [self.id, wife.id]);
assert.equal((await edit('b', { id: son.id, name: 'x', g: 'm', born: 1970 })).status, 400);
assert.equal((await edit('b', { id: wife.id, name: 'x', g: 'm' })).status, 400);
/* second parent: must be husband or wife of the first; several children at once */
const kid = await add('b', { relation: 'child', to: self.id, ...man });
assert.equal((await link('b', 'child', wife.id, dau.id, kid.id)).status, 200);
now = await by();
assert.deepEqual(now[dau.id].parents, [self.id, wife.id]);
assert.deepEqual(now[kid.id].parents, [self.id, wife.id]);
assert.equal((await link('b', 'child', son.id, self.id)).status, 409);      /* two parents already */
assert.equal((await link('b', 'child', son.id, dad.id)).status, 400);       /* would make a loop */
assert.equal((await link('b', 'spouse', son.id, dau.id)).status, 400);      /* brother and sister */
/* parents are off: a new one can't be added, an existing person can be linked */
const bride = await add('b', { relation: 'spouse', to: son.id, ...woman });
assert.equal((await link('b', 'spouse', son.id, bride.id)).status, 409);
db.prepare("UPDATE trees SET allow_parents = 0 WHERE owner = 'b'").run();
assert.equal((await add('b', { relation: 'parent', to: bride.id, ...man })).status, 403);
/* delete */
assert.equal((await del('b', wife.id)).status, 409);                        /* has children */
const gk = await add('b', { relation: 'child', to: son.id, other: bride.id, ...man });
const gkw = await add('b', { relation: 'spouse', to: gk.id, ...woman });
assert.equal((await del('b', gk.id)).status, 409);                          /* would cut off the wife */
assert.equal((await del('b', gkw.id)).status, 200);
assert.equal((await call('b', '/tree/home', { id: gk.id })).status, 200);
assert.equal((await del('b', gk.id)).status, 200);
assert.equal((await call('b', '/tree')).tree.home, null);
now = await by();
assert.ok(!now[gk.id]);
assert.deepEqual(now[bride.id].spouses, [son.id]);
/* access: nobody else, not even the website owner, can see or change a tree */
assert.equal((await call(null, '/trees')).status, 401);
const mine = (await call('a', '/trees'));
assert.deepEqual([mine.trees.length, mine.trees[0].name, mine.trees[0].people, mine.canCreate], [1, 'A', 3, false]);
assert.deepEqual((await call('boss', '/trees')).trees, []);
const before = JSON.stringify(await call('a', '/tree'));
for (const who of ['b', 'boss']) {
  const at = path => path + '?t=' + mine.trees[0].id;
  assert.equal((await call(who, at('/tree'))).tree, null);
  for (const [path, body] of [['/tree/home', { id: 'p2' }], ['/tree/import', { people: people(1) }],
    ['/tree/person', { relation: 'child', to: 'p0', ...man }], ['/tree/person/edit', { id: 'p1', ...man }],
    ['/tree/person/delete', { id: 'p2' }], ['/tree/link', { relation: 'spouse', to: 'p1', ids: ['p2'] }]])
    assert.equal((await call(who, at(path), body)).status, 404, who + ' ' + path);
}
assert.equal(JSON.stringify(await call('a', '/tree')), before);
assert.equal((await call('a', '/tree?t=nope')).tree, null);
/* share link */
const tid = mine.trees[0].id;
for (const who of ['b', 'boss']) {
  assert.equal((await call(who, '/tree/share?t=' + tid)).status, 404);
  assert.equal((await call(who, '/tree/share?t=' + tid, { action: 'new', days: 7 })).status, 404);
}
const { link: shared } = await call('a', '/tree/share', { action: 'new', days: 30 });
const seen = await call(null, '/view', { token: shared.token });
assert.ok(seen.people.length);
assert.ok(seen.people.every(p => !('born' in p) && !('died' in p) && !('added' in p)));
db.prepare('UPDATE links SET exp = 1').run();
assert.equal((await call(null, '/view', { token: shared.token })).status, 410);
await call('a', '/tree/share', { action: 'extend', days: 0 });
assert.ok((await call(null, '/view', { token: shared.token })).tree);
const next = (await call('a', '/tree/share', { action: 'new', days: 7 })).link;
assert.equal((await call(null, '/view', { token: shared.token })).status, 410);
await call('a', '/tree/share', { action: 'off' });
assert.equal((await call(null, '/view', { token: next.token })).status, 410);
/* admins */
const at = path => path + '?t=' + tid;
assert.equal((await call('b', at('/tree/admins'), { action: 'add', email: 'b@x.com' })).status, 404);
db.prepare("INSERT INTO admins (tree_id, email) VALUES (?, 'b')").run(tid);
assert.equal((await call('b', at('/tree'))).tree.owner, false);
assert.equal((await call('b', '/trees')).trees.find(t => t.id === tid).owned, 0);
for (const [path, body] of [['/tree/share'], ['/tree/share', { action: 'new', days: 7 }], ['/tree/admins'],
  ['/tree/admins', { action: 'remove', email: 'b' }], ['/tree/home', { id: 'p1' }], ['/tree/import', { people: people(1) }]])
  assert.equal((await call('b', at(path), body)).status, 404, 'admin ' + path);
db.prepare("UPDATE limits SET value = 1 WHERE name IN ('adds_per_day', 'deletes_per_day')").run();
const newKid = { relation: 'child', to: 'p0', ...man };
assert.ok((await call('b', at('/tree/person'), { ...newKid, name: '' })).status === 400);
const added = await call('b', at('/tree/person'), newKid);
assert.ok(added.id, 'a failed try does not use up the allowance');
assert.equal((await call('b', at('/tree/person'), newKid)).status, 429);
assert.ok((await call('b', at('/tree/person/delete'), { id: added.id })).ok);
assert.equal((await call('b', at('/tree/person/delete'), { id: added.id })).status, 429);
assert.ok((await call('a', at('/tree/person'), newKid)).ok, 'the owner has no daily limit');
assert.ok((await call('a', at('/tree/admins'), { action: 'remove', email: 'b' })).admins.length === 0);
assert.equal((await call('b', at('/tree'))).tree, null);
/* website owner page: no one else can use it */
const json = x => JSON.stringify(x);
const newSession = (token, email, exp = Date.now() + 1e6) => db.prepare('INSERT INTO sessions VALUES (?, ?, ?)')
  .run(createHash('sha256').update(token).digest('hex'), email, exp);
db.prepare("INSERT INTO admins (tree_id, email) VALUES (?, 'b')").run(tid);
const viewer = (await call('a', '/tree/share', { action: 'new', days: 7 })).link.token;
newSession('old', 'boss', 1);                       /* the website owner's session, expired */
const limitsBody = { trees_per_account: 5, people_per_tree: 500, adds_per_day: 50, deletes_per_day: 50 };
const attempts = [['/owner'], ['/owner/limits', limitsBody], ['/owner/tree', { id: tid, suspended: true }],
  ['/owner/tree', { id: tid, peopleLimit: 5000 }], ['/owner?t=' + tid], ['/owner/tree?t=' + tid, { id: tid, suspended: true }]];
const state = () => json(['limits', 'trees', 'suspended'].map(name => db.prepare('SELECT * FROM ' + name).all()));
const untouched = state();
const refused = async (who, status, label) => {
  for (const [path, body] of attempts) {
    const r = await call(who, path, body);
    assert.equal(r.status, status, label + ' ' + path);
    assert.ok(!r.trees && !r.limits, label + ' got data');
  }
};
await refused(null, 401, 'signed out');
await refused('made-up', 401, 'made-up session');
await refused('old', 401, 'expired session');
await refused(viewer, 401, 'share link holder');
await refused('a', 403, 'tree owner');
await refused('b', 403, 'tree admin');
for (const value of [undefined, '']) {
  env.OWNER_EMAIL = value;
  await refused('boss', 403, 'OWNER_EMAIL not set');
}
env.OWNER_EMAIL = 'someone-else';
await refused('boss', 403, 'former website owner');
env.OWNER_EMAIL = 'boss';
assert.equal(state(), untouched);

/* the website owner sees every tree, but not who is in it */
const page = await call('boss', '/owner');
assert.equal(page.status, 200);
assert.equal(page.trees.length, 2);
const treeA = () => call('boss', '/owner').then(r => r.trees.find(t => t.id === tid));
assert.deepEqual(Object.keys(await treeA()).sort(), ['addsMax', 'deletesMax', 'email', 'id', 'name', 'people', 'peopleLimit', 'suspended', 'treeLimit']);
assert.equal((await treeA()).email, 'a');
assert.equal((await treeA()).people, await count('a'));
for (const r of db.prepare('SELECT data FROM people').all()) {
  const p = JSON.parse(r.data);
  assert.ok(!json(page).includes(json(p.name)) && !json(page).includes(json(p.id)), 'a person is listed');
}

/* default limits */
for (const bad of [{ ...limitsBody, people_per_tree: 0 }, { ...limitsBody, adds_per_day: -1 }, { ...limitsBody, deletes_per_day: 1.5 },
  { ...limitsBody, trees_per_account: '2' }, { people_per_tree: 5 }])
  assert.equal((await call('boss', '/owner/limits', bad)).status, 400);
assert.equal(state(), untouched);
assert.deepEqual((await call('boss', '/owner/limits', limitsBody)).limits, limitsBody);
assert.equal((await call('a', '/trees')).canCreate, true);

/* one tree's people limit */
const n = await count('a');
for (const bad of [0, -1, 2.5, '9', undefined])
  assert.equal((await call('boss', '/owner/tree', { id: tid, peopleLimit: bad })).status, 400);
assert.equal((await call('boss', '/owner/tree', { id: 'nope', suspended: true })).status, 404);
await call('boss', '/owner/tree', { id: tid, peopleLimit: n });
assert.equal((await treeA()).peopleLimit, n);
assert.equal((await call('a', at('/tree/person'), newKid)).status, 409);
await call('boss', '/owner/tree', { id: tid, peopleLimit: null });       /* back to the default of 500 */
assert.ok((await call('a', at('/tree/person'), newKid)).ok);

/* suspend: nobody can view or change the tree */
const treeData = () => json(['trees', 'people', 'links', 'admins', 'usage'].map(name => db.prepare('SELECT * FROM ' + name).all()));
assert.ok((await call(null, '/view', { token: viewer })).tree);
await call('boss', '/owner/tree', { id: tid, suspended: true });
assert.equal((await treeA()).suspended, true);
const frozen = treeData();
assert.equal((await call(null, '/view', { token: viewer })).status, 410);
const every = [['/tree/home', { id: 'p1' }], ['/tree/import', { people: people(1) }], ['/tree/person', newKid],
  ['/tree/person/edit', { id: 'p1', ...man }], ['/tree/person/delete', { id: 'p2' }], ['/tree/link', { relation: 'spouse', to: 'p1', ids: ['p2'] }],
  ['/tree/share'], ['/tree/share', { action: 'new', days: 7 }], ['/tree/share', { action: 'extend', days: 0 }], ['/tree/share', { action: 'off' }],
  ['/tree/admins'], ['/tree/admins', { action: 'add', email: 'c@x.com' }], ['/tree/admins', { action: 'remove', email: 'b' }]];
for (const who of ['a', 'b', 'boss']) {
  const got = await call(who, at('/tree'));
  assert.ok(got.tree === null && !got.people, who + ' can view a suspended tree');
  for (const [path, body] of every) assert.equal((await call(who, at(path), body)).status, 404, 'suspended: ' + who + ' ' + path);
}
assert.equal(treeData(), frozen);
for (const who of ['a', 'b']) {
  const listed = (await call(who, '/trees')).trees.find(t => t.id === tid);
  assert.deepEqual([listed.suspended, listed.people], [true, null]);
}
await call('boss', '/owner/limits', { ...limitsBody, trees_per_account: 1 });
assert.equal((await call('a', '/tree', { name: 'Another' })).status, 409, 'a suspended tree still counts');
assert.ok((await call('b', '/tree')).tree, 'other trees are not affected');

/* restore */
await call('boss', '/owner/tree', { id: tid, suspended: false });
assert.ok((await call('a', at('/tree'))).tree);
assert.equal((await call('b', at('/tree'))).tree.owner, false);
assert.ok((await call(null, '/view', { token: viewer })).tree);
/* settings and deleting a tree: the owner only */
const settings = { name: 'Renamed tree', allowParents: true, home: 'p2' };
const rows = () => json(['trees', 'people', 'links', 'admins', 'usage', 'suspended'].map(name => db.prepare('SELECT * FROM ' + name).all()));
const kept = rows();
for (const [who, status] of [[null, 401], [viewer, 401], ['b', 404], ['boss', 404]]) {   /* b is an admin of this tree */
  assert.equal((await call(who, at('/tree/settings'), settings)).status, status, 'settings ' + who);
  assert.equal((await call(who, at('/tree/delete'), { name: 'A' })).status, status, 'delete ' + who);
}
for (const bad of [{ ...settings, name: '  ' }, { ...settings, allowParents: 'yes' }, { ...settings, home: 'nobody' }, { ...settings, home: self.id }])
  assert.equal((await call('a', at('/tree/settings'), bad)).status, 400);
assert.equal((await call('a', at('/tree/delete'), { name: 'a' })).status, 400);
assert.equal((await call('a', at('/tree/delete'), {})).status, 400);
await call('boss', '/owner/tree', { id: tid, suspended: true });
assert.equal((await call('a', at('/tree/settings'), settings)).status, 404);
assert.equal((await call('a', at('/tree/delete'), { name: 'A' })).status, 404);
await call('boss', '/owner/tree', { id: tid, suspended: false });
assert.equal(rows(), kept);

assert.ok((await call('a', at('/tree/settings'), settings)).ok);
let saved = (await call('a', at('/tree'))).tree;
assert.deepEqual([saved.name, saved.home, saved.allowParents], ['Renamed tree', 'p2', true]);
assert.ok((await call('a', at('/tree/settings'), { name: 'Renamed tree', allowParents: false, home: null })).ok);
saved = (await call('a', at('/tree'))).tree;
assert.deepEqual([saved.home, saved.allowParents], ['p2', false], 'null keeps the home person');

/* the downloaded people can be imported again */
const { clean } = await import(pathToFileURL(dir + '/people.js'));
const exported = (await call('a', at('/tree'))).people;
assert.deepEqual(clean(JSON.parse(json(exported))).map(p => [p.id, p.name, p.parents]), exported.map(p => [p.id, p.name, p.parents]));

/* delete: everything for this tree goes, other trees stay */
const otherPeople = await count('b');
assert.ok((await call('a', at('/tree/delete'), { name: ' Renamed  tree ' })).ok);
for (const name of ['people', 'links', 'admins', 'usage', 'suspended'])
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM ' + name + ' WHERE tree_id = ?').get(tid).n, 0, name);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM trees WHERE id = ?').get(tid).n, 0);
assert.equal((await call(null, '/view', { token: viewer })).status, 410);
assert.equal((await call('a', at('/tree'))).tree, null);
assert.equal(await count('b'), otherPeople);
assert.equal((await call('a', '/trees')).canCreate, true);
/* suggestions: only with a working link to send, only owner and admins to read */
db.prepare("INSERT INTO trees (id, owner, name, allow_parents, created) VALUES ('s1', 'a', 'S', 1, 0)").run();
db.prepare("INSERT INTO links VALUES ('s1', 'tok', NULL)").run();
assert.equal((await call(null, '/suggest', { token: 'bad', name: 'N', text: 'T' })).status, 410);
assert.equal((await call(null, '/suggest', { token: 'tok', name: '', text: 'T' })).status, 400);
assert.equal((await call(null, '/suggest', { token: 'tok', name: 'N', text: 'T' })).status, 200);
assert.equal((await call('b', '/tree/suggestions?t=s1')).status, 404);
const waiting = (await call('a', '/tree/suggestions?t=s1')).suggestions;
assert.equal(waiting.length, 1);
assert.equal((await call('a', '/tree/suggestions?t=s1', { id: waiting[0].id })).suggestions.length, 0);
assert.deepEqual((await call(null, '/view', { token: 'tok' })).recent, []);
/* an admin needs both a name and an email */
const s1 = (body) => call('a', '/tree/admins?t=s1', { action: 'add', ...body });
assert.equal((await s1({ email: 'c@x.com' })).status, 400);
assert.equal((await s1({ name: 'C' })).status, 400);
assert.deepEqual((await s1({ name: 'C', email: 'c@x.com' })).admins, [{ name: 'C', email: 'c@x.com' }]);
/* one account can be allowed more trees */
assert.equal((await call('a', '/trees')).canCreate, false);
assert.equal((await call('boss', '/owner/tree', { id: 's1', treeLimit: 5 })).trees.find(t => t.id === 's1').treeLimit, 5);
assert.equal((await call('a', '/trees')).canCreate, true);
/* replace a tree with a file: owner only, name typed, nothing changes if anything is wrong */
db.prepare("INSERT INTO trees (id, owner, name, allow_parents, created) VALUES ('r1', 'a', 'R', 1, 0)").run();
const r1 = (who, body) => call(who, '/tree/import?t=r1', body);
const ids = async () => (await call('a', '/tree?t=r1')).people.map(p => p.id);
const file = list => ({ people: list.map(id => ({ id, name: id })), replace: true, name: 'R' });
assert.equal((await r1('a', { people: file(['x', 'y']).people })).status, 200);
assert.ok((await call('a', '/tree/home?t=r1', { id: 'y' })).ok);
assert.equal((await r1(null, file(['z']))).status, 401);
assert.equal((await r1('b', file(['z']))).status, 404);
db.prepare("INSERT INTO admins (tree_id, email) VALUES ('r1', 'b')").run();
assert.equal((await r1('b', file(['z']))).status, 404);
assert.equal((await r1('a', { ...file(['z']), name: 'wrong' })).status, 400);
assert.equal((await r1('a', { ...file(['z']), replace: 'yes' })).status, 409);
assert.equal((await r1('a', file([]))).status, 400);
assert.equal((await r1('a', file(Array.from({ length: 501 }, (_, i) => 'n' + i)))).status, 409);
assert.deepEqual(await ids(), ['x', 'y']);
db.prepare("INSERT INTO suspended VALUES ('r1')").run();
assert.equal((await r1('a', file(['z']))).status, 404);
db.prepare("DELETE FROM suspended WHERE tree_id = 'r1'").run();
assert.ok((await r1('a', file(['y', 'z']))).ok);
assert.deepEqual(await ids(), ['y', 'z']);
assert.equal((await call('a', '/tree?t=r1')).tree.home, 'y');
assert.ok((await r1('a', file(['z']))).ok);
assert.equal((await call('a', '/tree?t=r1')).tree.home, null);
assert.equal((await call('a', '/tree?t=s1')).people.length, 0);
/* the tree owner can set lower daily limits for admins, never higher */
db.prepare("INSERT INTO trees (id, owner, name, allow_parents, created) VALUES ('d1', 'a', 'D', 1, 0)").run();
db.prepare("INSERT INTO admins (tree_id, email) VALUES ('d1', 'b')").run();
db.prepare("UPDATE limits SET value = 3 WHERE name = 'adds_per_day'").run();
db.prepare("UPDATE limits SET value = 2 WHERE name = 'deletes_per_day'").run();
const set = (who, adds_per_day, deletes_per_day) => call(who, '/tree/admins?t=d1', { action: 'limits', adds_per_day, deletes_per_day });
assert.equal((await set('b', 1, 1)).status, 404);
for (const bad of [4, -1, 1.5, '1', undefined]) assert.equal((await set('a', bad, null)).status, 400);
assert.equal((await set('a', null, 3)).status, 400);
assert.ok((await call('a', '/tree/import?t=d1', { people: [{ id: 'k', name: 'K' }] })).ok);
const addKid = (who, name) => call(who, '/tree/person?t=d1', { relation: 'child', to: 'k', name, g: 'm' });
assert.deepEqual((await set('a', 1, 0)).limits, { adds_per_day: 1, deletes_per_day: 0 });
const first = await addKid('b', 'One');
assert.ok(first.ok);
assert.equal((await addKid('b', 'Two')).status, 429);
assert.ok((await addKid('a', 'Owner has no daily limit')).ok);
assert.equal((await call('b', '/tree/person/delete?t=d1', { id: first.id })).status, 429);
assert.equal((await set('a', 3, null)).status, 200);
db.prepare("UPDATE limits SET value = 1 WHERE name = 'adds_per_day'").run();
assert.equal((await addKid('b', 'Three')).status, 429);
assert.ok((await call('b', '/tree/person/delete?t=d1', { id: first.id })).ok);
console.log('All tests passed.');

/* the website owner creates no trees */
assert.equal((await call('boss', '/tree', { name: 'Mine' })).status, 403);
assert.equal((await call('boss', '/trees')).canCreate, false);

/* the website owner's own daily limits for one tree */
const one = (addsMax, deletesMax) => call('boss', '/owner/tree', { id: 'd1', addsMax, deletesMax });
const admin = () => call('a', '/tree/admins?t=d1');
assert.equal((await one(-1, 0)).status, 400);
assert.equal((await call('a', '/owner/tree', { id: 'd1', addsMax: 9, deletesMax: 9 })).status, 403);
assert.equal((await one(7, 4)).status, 200);
assert.deepEqual((await admin()).max, { adds_per_day: 7, deletes_per_day: 4 });
assert.equal((await one(null, null)).status, 200);
assert.equal((await admin()).max.adds_per_day, 1);
console.log('Owner account and per-tree limit checks passed.');
