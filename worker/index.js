/* receives requests and passes them on */
import { cors, reply } from './http.js';
import { signIn, signOut, who } from './auth.js';
import { listTrees, getTree, createTree, setHome } from './trees.js';
import { getShare, setShare, viewTree } from './share.js';
import { getAdmins, setAdmin } from './admins.js';
import { suggest, getSuggestions, removeSuggestion } from './suggest.js';
import { propose } from './changes.js';
import { getChanges, reviewChange } from './review.js';
import { setSettings, deleteTree } from './settings.js';
import { getMine, addShared, removeShared, setLast, setMain } from './mine.js';
import { daily } from './daily.js';
import { getOwner, setLimits, setOwnerTree } from './owner.js';
import { importPeople } from './people.js';
import { addPerson } from './add.js';
import { editPerson, deletePerson, linkPeople } from './edit.js';

import { getGuest, setGuest } from './guest.js';
import { agree } from './agree.js';

const TREE = { 'GET /mine': getMine, 'POST /mine/shared': addShared, 'POST /mine/remove': removeShared, 'POST /mine/last': setLast, 'POST /mine/main': setMain,
  'GET /trees': listTrees, 'GET /tree': getTree, 'POST /tree': createTree, 'POST /tree/home': setHome, 'POST /tree/settings': setSettings, 'POST /tree/delete': deleteTree, 'POST /tree/import': importPeople, 'POST /tree/person': daily('add', 'adds_per_day', 'additions', addPerson),
  'POST /tree/person/edit': editPerson, 'POST /tree/person/delete': daily('delete', 'deletes_per_day', 'deletions', deletePerson), 'POST /tree/link': linkPeople,
  'GET /tree/share': getShare, 'POST /tree/share': setShare,
  'GET /tree/guest': getGuest, 'POST /tree/guest': setGuest,
  'GET /tree/admins': getAdmins, 'POST /tree/admins': setAdmin,
  'GET /tree/suggestions': getSuggestions, 'POST /tree/suggestions': removeSuggestion,
  'GET /tree/changes': getChanges, 'POST /tree/changes': reviewChange };

/* for the website owner only. The role is checked here on every request. */
const OWNER = { 'GET /owner': getOwner, 'POST /owner/limits': setLimits, 'POST /owner/tree': setOwnerTree };

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env) });
    const route = req.method + ' ' + new URL(req.url).pathname;
    try {
      if (route === 'POST /auth/google') return await signIn(env, req);
      if (route === 'POST /auth/signout') return await signOut(env, req);
      if (route === 'GET /me') {
        const user = await who(env, req);
        return user ? reply(env, { user }) : reply(env, { error: 'Please sign in.' }, 401);
      }
      if (route === 'POST /view') return await viewTree(env, req);
      if (route === 'POST /suggest') return await suggest(env, req);
      if (route === 'POST /propose') return await propose(env, req);
      if (route === 'POST /agree') {
        const user = await who(env, req);
        return user ? await agree(env, req, user) : reply(env, { error: 'Please sign in.' }, 401);
      }
      if (TREE[route]) {
        const user = await who(env, req);
        if (!user) return reply(env, { error: 'Please sign in.' }, 401);
        if (!user.agreed) return reply(env, { error: 'Please agree to the Terms of Use first.', terms: true }, 403);
        return await TREE[route](env, req, user);
      }
      if (OWNER[route]) {
        const user = await who(env, req);
        if (!user) return reply(env, { error: 'Please sign in.' }, 401);
        return user.role === 'owner' ? await OWNER[route](env, req) : reply(env, { error: 'Only the website owner can open this page.' }, 403);
      }
      return reply(env, { error: 'Not found.' }, 404);
    } catch (e) {
      console.error(e);
      return reply(env, { error: 'Something went wrong. Please try again.' }, 500);
    }
  }
};
