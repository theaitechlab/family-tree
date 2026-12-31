/* sign-in and sign-out on the welcome page */
import { api, session } from './api.js';
import { CLIENT_ID } from './config.js';
import { afterSignIn, homePage } from './shared.js';

const $ = id => document.getElementById(id);
const say = text => { $('msg').textContent = text; };

function show(user) {
  $('out').hidden = !!user;
  $('in').hidden = !user;
  /* the website owner has no trees, so goes straight to their own page */
  if (user?.role === 'owner') return location.replace('owner.html');
  if (!user) return showButton();
  if (!$('open')) $('role').insertAdjacentHTML('afterend', '<p><a id="open" href="trees.html">My trees</a></p>');
  $('who').textContent = 'Signed in as ' + (user.name || user.email) + ' (' + user.email + ')';
  $('role').textContent = 'Your account is ready.';
}

let loaded;
const loadGoogle = () => loaded || (loaded = new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client';
  s.onload = ok;
  s.onerror = () => { loaded = null; s.remove(); no(); };
  document.head.appendChild(s);
}));

async function showButton() {
  try { await loadGoogle(); } catch (e) { return say('Could not reach Google. Check your connection and reload.'); }
  google.accounts.id.initialize({ client_id: CLIENT_ID, callback: signedIn });
  google.accounts.id.renderButton($('gBtn'), { theme: 'outline', size: 'medium', width: 260 });
}

async function signedIn(res) {
  say('Signing in…');
  try {
    const data = await api('/auth/google', { credential: res.credential });
    session.set(data.session);
    location.assign(data.user.role === 'owner' ? 'owner.html' : await afterSignIn());
  } catch (e) { say(e.message); }
}

$('signOut').onclick = async () => {
  try { await api('/auth/signout', {}); } catch (e) {}
  session.set('');
  say('You are signed out.');
  show(null);
};

async function start() {
  if (!session.get()) return show(null);
  try {
    const { user } = await api('/me');
    /* signed in: go to the home tree, unless "Account and sign out" was tapped */
    if (user.role !== 'owner' && location.hash !== '#account') return location.replace(await homePage());
    show(user);
  }
  catch (e) {
    if (e.status === 401) { session.set(''); show(null); }
    else say(e.message);
  }
}
start();
