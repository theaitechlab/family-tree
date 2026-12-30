/* default limits; a tree can have its own people limit */
export const limit = async (env, name) =>
  (await env.DB.prepare('SELECT value FROM limits WHERE name = ?').bind(name).first())?.value ?? 0;
export const peopleLimit = async (env, tree) => tree.people_limit ?? await limit(env, 'people_per_tree');
/* the website owner can give one account its own number of trees */
export const treeLimit = async (env, email) =>
  (await env.DB.prepare('SELECT tree_limit FROM users WHERE email = ?').bind(email).first())?.tree_limit ?? await limit(env, 'trees_per_account');
