// run: node tests/auth.test.mjs   (Node 22 or later)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker/index.js';

const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
const stmt = (q, a = []) => ({
  bind: (...x) => stmt(q, x),
  first: async () => sql.prepare(q).get(...a) || null,
  run: async () => sql.prepare(q).run(...a)
});
const env = { DB: { prepare: q => stmt(q), batch: async l => { for (const s of l) await s.run(); } },
  CLIENT_ID: 'cid', OWNER_EMAIL: 'Boss@x.com', SITE_ORIGIN: 'https://site' };

const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', pair.publicKey), kid: 'k' };
globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }));
const b64 = x => Buffer.from(x).toString('base64url');
async function token(claims) {
  const body = b64(JSON.stringify({ alg: 'RS256', kid: 'k' })) + '.' + b64(JSON.stringify(
    { aud: 'cid', iss: 'accounts.google.com', exp: Date.now() / 1000 + 600, email_verified: true, name: 'A', ...claims }));
  return body + '.' + b64(Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(body))));
}
const call = async (method, path, body, auth) => {
  const r = await worker.fetch(new Request('https://w' + path, { method, body: body && JSON.stringify(body), headers: auth ? { Authorization: 'Bearer ' + auth } : {} }), env);
  return { status: r.status, data: await r.json() };
};
const signIn = async claims => call('POST', '/auth/google', { credential: await token(claims) });

const owner = await signIn({ email: 'boss@x.com' });
assert.equal(owner.data.user.role, 'owner');
const user = await signIn({ email: 'other@x.com' });
assert.equal(user.data.user.role, 'user');
assert.equal((await call('GET', '/me', null, user.data.session)).data.user.email, 'other@x.com');
assert.equal((await call('GET', '/me')).status, 401);
assert.equal((await call('GET', '/me', null, 'made-up')).status, 401);
for (const bad of [{ aud: 'another' }, { iss: 'evil' }, { exp: 1 }, { email_verified: false }])
  assert.equal((await signIn({ email: 'a@x.com', ...bad })).status, 401);
const good = await token({ email: 'a@x.com' });
const forged = good.split('.')[0] + '.' + b64(JSON.stringify({ aud: 'cid', email: 'boss@x.com' })) + '.' + good.split('.')[2];
assert.equal((await call('POST', '/auth/google', { credential: forged })).status, 401);
/* first sign-in: nothing opens until the terms are accepted */
assert.equal(user.data.user.agreed, false);
const blocked = await call('GET', '/trees', null, user.data.session);
assert.equal(blocked.status, 403);
assert.equal(blocked.data.terms, true);
assert.equal((await call('POST', '/agree', { agree: true })).status, 401);
assert.equal((await call('POST', '/agree', {}, user.data.session)).status, 400);
assert.equal((await call('POST', '/agree', { agree: true }, user.data.session)).status, 200);
assert.equal((await call('GET', '/me', null, user.data.session)).data.user.agreed, true);
assert.equal((await signIn({ email: 'other@x.com' })).data.user.agreed, true);
assert.equal(owner.data.user.agreed, true);
await call('POST', '/auth/signout', {}, user.data.session);
assert.equal((await call('GET', '/me', null, user.data.session)).status, 401);
console.log('All sign-in checks passed.');
