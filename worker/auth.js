/* Google sign-in, sessions and the website owner */
import { reply } from './http.js';
import { hasAgreed } from './agree.js';

const DAYS30 = 30 * 86400000;
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const read = x => JSON.parse(new TextDecoder().decode(unb64(x)));
const sha = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))),
  x => x.toString(16).padStart(2, '0')).join('');
const bearer = req => (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
/* if OWNER_EMAIL is missing, nobody is the website owner */
const roleOf = (env, email) => {
  const owner = String(env.OWNER_EMAIL || '').trim().toLowerCase();
  return owner && email === owner ? 'owner' : 'user';
};

/* the verified Google account, or null */
async function googleUser(env, token) {
  try {
    const [h, p, sig] = String(token).split('.');
    const head = read(h), c = read(p);
    const { keys } = await (await fetch('https://www.googleapis.com/oauth2/v3/certs')).json();
    const jwk = keys.find(k => k.kid === head.kid);
    if (!jwk || head.alg !== 'RS256') return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64(sig), new TextEncoder().encode(h + '.' + p))) return null;
    if (c.aud !== env.CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(c.iss)) return null;
    if (!(c.exp * 1000 > Date.now()) || !(c.email_verified === true || c.email_verified === 'true')) return null;
    return { email: String(c.email).toLowerCase(), name: String(c.name || '').slice(0, 120) };
  } catch (e) { return null; }
}

/* who is asking: { email, name, role, agreed } or null. Later files use this too. */
export async function who(env, req) {
  const token = bearer(req);
  if (!token) return null;
  const u = await env.DB.prepare('SELECT u.email, u.name FROM sessions s JOIN users u ON u.email = s.email WHERE s.hash = ? AND s.exp > ?')
    .bind(await sha(token), Date.now()).first();
  if (!u) return null;
  const role = roleOf(env, u.email);
  return { email: u.email, name: u.name, role, agreed: role === 'owner' || await hasAgreed(env, u.email) };
}

export async function signIn(env, req) {
  const body = await req.json().catch(() => ({}));
  const g = await googleUser(env, body && body.credential);
  if (!g) return reply(env, { error: 'Google sign-in failed. Please try again.' }, 401);
  const session = Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2, '0')).join('');
  await env.DB.batch([
    env.DB.prepare('INSERT INTO users (email, name, created) VALUES (?, ?, ?) ON CONFLICT(email) DO UPDATE SET name = excluded.name')
      .bind(g.email, g.name, Date.now()),
    env.DB.prepare('DELETE FROM sessions WHERE exp <= ?').bind(Date.now()),
    env.DB.prepare('INSERT INTO sessions (hash, email, exp) VALUES (?, ?, ?)').bind(await sha(session), g.email, Date.now() + DAYS30)
  ]);
  const role = roleOf(env, g.email);
  return reply(env, { session, user: { ...g, role, agreed: role === 'owner' || await hasAgreed(env, g.email) } });
}

export async function signOut(env, req) {
  await env.DB.prepare('DELETE FROM sessions WHERE hash = ?').bind(await sha(bearer(req))).run();
  return reply(env, { ok: true });
}
