/* daily limits for admins. The owner has none. */
import { reply } from './http.js';
import { adminLimit } from './limits.js';
import { myTree } from './trees.js';

/* takes one from today's allowance before the change, and gives it back if the change fails */
export const daily = (kind, limitName, word, handler) => async (env, req, user) => {
  const t = await myTree(env, user, req);
  if (!t || t.is_owner) return handler(env, req, user);
  const key = [t.id, user.email, new Date().toISOString().slice(0, 10), kind], max = await adminLimit(env, t, limitName);
  if (max === 0) return reply(env, { error: `Admins can’t make ${word} in this tree.` }, 429);
  const took = await env.DB.prepare('INSERT INTO usage (tree_id, email, day, kind, n) SELECT ?, ?, ?, ?, 1 WHERE ? > 0 ON CONFLICT (tree_id, email, day, kind) DO UPDATE SET n = n + 1 WHERE n < ?')
    .bind(...key, max, max).run();
  if (!took.meta.changes) return reply(env, { error: `You have reached today’s limit of ${max} ${word}. Try again tomorrow.` }, 429);
  let res;
  try { res = await handler(env, req, user); }
  finally {
    if (!res?.ok) await env.DB.prepare('UPDATE usage SET n = n - 1 WHERE tree_id = ? AND email = ? AND day = ? AND kind = ?').bind(...key).run();
  }
  return res;
};
