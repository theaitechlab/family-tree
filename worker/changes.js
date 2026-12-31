/* suggested changes: sent with a "suggest changes" link. They are only stored; nothing in the tree changes here. */
import { names } from './names.js';
import { reply } from './http.js';

const WAITING = 50, PER_DEVICE = 10;
const text = (v, n) => String(v ?? '').trim().slice(0, n);
const year = v => Number.isInteger(v) && v >= 1000 && v <= new Date().getFullYear();

/* keeps known fields only. An empty year is left out, so it never wipes a stored one. */
function fields(d) {
  const x = {};
  const who = names(d);
  if (who.name) Object.assign(x, who);
  if (d?.g === 'm' || d?.g === 'f') x.g = d.g;
  for (const k of ['born', 'died']) if (d?.[k] != null) { if (!year(d[k])) return null; x[k] = d[k]; }
  if (typeof d?.deceased === 'boolean') x.deceased = d.deceased;
  if (typeof d?.bio === 'string') x.bio = d.bio.slice(0, 4000);
  return x;
}

export async function propose(env, req) {
  const b = await req.json().catch(() => null);
  const t = await env.DB.prepare('SELECT t.id, t.allow_parents FROM edit_links l JOIN trees t ON t.id = l.tree_id WHERE l.token = ? AND (l.exp IS NULL OR l.exp > ?) AND NOT EXISTS (SELECT 1 FROM suspended WHERE tree_id = t.id)')
    .bind(String(b?.token || ''), Date.now()).first();
  if (!t) return reply(env, { error: 'This link can’t be used to suggest changes. Ask the person who sent it for a new one.' }, 410);
  const bad = error => reply(env, { error }, 400);
  const by = text(b.by, 60), data = fields(b.data);
  if (!by) return bad('Enter your name.');
  if (!data) return bad('Enter a year as four digits, not in the future.');
  const row = await env.DB.prepare('SELECT data FROM people WHERE tree_id = ? AND id = ?').bind(t.id, String(b.person)).first();
  if (!row) return bad('That person is not in the tree.');
  const before = JSON.parse(row.data);
  if (b.kind === 'add') {
    if (!['spouse', 'child', 'parent'].includes(b.relation)) return bad('Choose who to add.');
    if (b.relation === 'parent' && (!t.allow_parents || before.parents?.length >= 2)) return bad('A parent can’t be added to this person.');
    if (!data.name || !data.g) return bad('Enter a name and gender.');
    data.relation = b.relation;
    if (b.relation === 'child' && [...(before.spouses || []), ...(before.ex || [])].includes(b.other)) data.other = b.other;
    /* brothers and sisters the sender says share a second parent. The reviewer can change the ticks. */
    if (b.relation === 'parent' && Array.isArray(b.share)) data.share = b.share.filter(i => typeof i === 'string').slice(0, 30);
  } else if (b.kind !== 'edit' || !Object.keys(data).length) return bad('Nothing was changed.');

  /* a daily cap for each device, so one person can't fill the list. Only a hash of the address is kept. */
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t.id + (req.headers.get('CF-Connecting-IP') || '')));
  const device = 'device:' + Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, '0')).join('');
  const day = new Date().toISOString().slice(0, 10);
  const used = await env.DB.prepare("SELECT n FROM usage WHERE tree_id = ? AND email = ? AND day = ? AND kind = 'propose'").bind(t.id, device, day).first();
  if (used?.n >= PER_DEVICE) return reply(env, { error: 'You have sent many changes today. Please try again tomorrow.' }, 429);
  const r = await env.DB.prepare('INSERT INTO changes (id, tree_id, kind, person, data, before, name, created) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM changes WHERE tree_id = ?) < ?')
    .bind(crypto.randomUUID(), t.id, b.kind, before.id, JSON.stringify(data), row.data, by, Date.now(), t.id, WAITING).run();
  if (!r.meta.changes) return reply(env, { error: 'Too many changes are waiting. Please try again later.' }, 429);
  await env.DB.prepare("INSERT INTO usage (tree_id, email, day, kind, n) VALUES (?, ?, ?, 'propose', 1) ON CONFLICT (tree_id, email, day, kind) DO UPDATE SET n = n + 1").bind(t.id, device, day).run();
  return reply(env, { ok: true });
}
