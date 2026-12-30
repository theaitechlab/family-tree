/* default limits; a tree can have its own people limit */
export const limit = async (env, name) =>
  (await env.DB.prepare('SELECT value FROM limits WHERE name = ?').bind(name).first())?.value ?? 0;
export const peopleLimit = async (env, tree) => tree.people_limit ?? await limit(env, 'people_per_tree');
