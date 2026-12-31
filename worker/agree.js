/* the Terms of Use are accepted once, at first sign-in. The website owner is not asked. */
import { reply } from './http.js';

export const TERMS = '1.0';

export const hasAgreed = async (env, email) => !!await env.DB.prepare('SELECT 1 FROM agreements WHERE email = ?').bind(email).first();

export async function agree(env, req, user) {
  const b = await req.json().catch(() => null);
  if (b?.agree !== true) return reply(env, { error: 'Tick the box to continue.' }, 400);
  await env.DB.prepare('INSERT OR IGNORE INTO agreements (email, version, at) VALUES (?, ?, ?)').bind(user.email, TERMS, Date.now()).run();
  return reply(env, { ok: true });
}
