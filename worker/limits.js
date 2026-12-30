/* default limits; a tree can have its own people and daily admin limits, and its owner can lower the daily ones */
export const limit = async (env, name) =>
  (await env.DB.prepare('SELECT value FROM limits WHERE name = ?').bind(name).first())?.value ?? 0;
/* the tree owner's number, but never above the website owner's */
const OWN_MAX = { adds_per_day: 'adds_max', deletes_per_day: 'deletes_max' };
export const maxDaily = async (env, tree, name) => tree[OWN_MAX[name]] ?? await limit(env, name);
export const adminLimit = async (env, tree, name) => Math.min(await maxDaily(env, tree, name), tree[name] ?? Infinity);
export const peopleLimit = async (env, tree) => tree.people_limit ?? await limit(env, 'people_per_tree');
/* the website owner can give one account its own number of trees */
export const treeLimit = async (env, email) =>
  (await env.DB.prepare('SELECT tree_limit FROM users WHERE email = ?').bind(email).first())?.tree_limit ?? await limit(env, 'trees_per_account');
