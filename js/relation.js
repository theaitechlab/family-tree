/* "How are we related?": pick two people, see what the second is to the first and the chain between them */
import { P, BY } from './view.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sexed = (p, m, f) => p.g === 'f' ? f : m;
const kids = id => P.filter(c => c.parents.includes(id));
const greats = n => 'great-'.repeat(Math.max(0, n));
const ordinal = n => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n] || n + 'th';
const spouseWord = p => sexed(p, 'husband', 'wife');
const apart = p => p.parents.length === 2 && !!BY[p.parents[0]]?.ex?.includes(p.parents[1]);

/* every ancestor (and the person) with the steps to reach them */
function upLines(id) {
  const m = new Map([[id, [id]]]), q = [id];
  while (q.length) { const x = q.shift(); for (const y of BY[x].parents) if (BY[y] && !m.has(y)) { m.set(y, [...m.get(x), y]); q.push(y); } }
  return m;
}
/* what b is to a by blood, or null. k marks a parent, child, brother or sister; detail says which side. */
function blood(a, b) {
  const A = upLines(a), B = upLines(b);
  let best = null;
  for (const [c, up] of A) { const down = B.get(c); if (down && (!best || up.length + down.length < best.up.length + best.down.length)) best = { up, down }; }
  if (!best) return null;
  const x = best.up.length - 1, y = best.down.length - 1, p = BY[b];
  const line = (n, word) => n === 1 ? word : greats(n - 2) + 'grand' + word;
  const side = () => sexed(BY[best.up[1]], 'father’s ', 'mother’s ');
  const via = () => sexed(BY[best.down[1]], 'brother’s ', 'sister’s ');
  let term, detail = '', k = '', of = null;
  if (!x && !y) return null;
  else if (!x) { term = line(y, sexed(p, 'son', 'daughter')); if (y === 1) k = 'child'; }
  else if (!y) { term = line(x, sexed(p, 'father', 'mother')); if (x === 1) k = 'parent'; }
  else if (x === 1 && y === 1) {
    const pa = BY[a].parents, pb = p.parents;
    term = (pa.length === 2 && pb.length === 2 && pa.filter(i => pb.includes(i)).length === 1 ? 'half-' : '') + sexed(p, 'brother', 'sister');
    k = 'sibling';
  }
  else if (x === 1) { term = (y > 2 ? greats(y - 3) + 'grand' : '') + sexed(p, 'nephew', 'niece'); if (y === 2) detail = via() + sexed(p, 'son', 'daughter'); }
  else if (y === 1) { term = greats(x - 2) + sexed(p, 'uncle', 'aunt'); if (x === 2) detail = side() + sexed(p, 'brother', 'sister'); }
  else {
    const r = Math.abs(x - y);
    term = ordinal(Math.min(x, y) - 1) + ' cousin';
    /* cousins of different generations are named through the relative who is level with the cousin */
    if (x > y) { const z = BY[best.up[r]], rel = line(r, sexed(z, 'father', 'mother')); of = who => `${term} of ${who}’s ${rel}, ${z.name}`; }
    if (y > x) { const z = BY[best.down[r]], rel = line(r, sexed(p, 'son', 'daughter')); of = who => `${rel} of ${who}’s ${term}, ${z.name}`; }
    if (x === 2 && y === 2) detail = side() + via() + sexed(p, 'son', 'daughter');
  }
  return { term, detail, k, of, path: [...best.up, ...best.down.slice(0, -1).reverse()] };
}
/* shortest chain through any family link, for people connected only by marriage */
function linkPath(a, b) {
  const seen = new Map([[a, [a]]]), q = [a];
  while (q.length) {
    const x = q.shift();
    if (x === b) return seen.get(x);
    const path = seen.get(x), from = path[path.length - 2];
    const up = apart(BY[x]) && BY[x].parents.includes(from) ? [] : BY[x].parents;   /* never step from one divorced parent to the other */
    for (const y of [...up, ...BY[x].spouses, ...kids(x).map(c => c.id)]) if (BY[y] && !seen.has(y)) { seen.set(y, [...path, y]); q.push(y); }
  }
  return null;
}
export function relation(a, b) {
  const A = BY[a].name, B = BY[b].name, say = t => `${B} is ${A}’s ${t}.`;
  if (BY[a].spouses.includes(b)) return { text: say(spouseWord(BY[b])), path: [a, b] };
  const r = blood(a, b);
  if (r?.of) return { text: `${B} is the ${r.of(A)}.`, path: r.path };
  if (r) return { text: say(r.term + (r.detail ? ` (${r.detail})` : '')), path: r.path };
  /* relatives of my husband or wife */
  for (const s of BY[a].spouses) {
    const t = BY[s] && blood(s, b);
    if (!t) continue;
    const sp = spouseWord(BY[s]);
    if (t.of) return { text: `${B} is the ${t.of(BY[s].name)}. ${BY[s].name} is ${A}’s ${sp}.`, path: [a, ...t.path] };
    return { text: t.k === 'parent' || t.k === 'sibling' ? say(`${t.term}-in-law (${sp}’s ${t.term})`) : `${B} is the ${t.term} of ${A}’s ${sp}, ${BY[s].name}.`, path: [a, ...t.path] };
  }
  /* the parents of my son's wife or my daughter's husband */
  for (const c of kids(a)) for (const cs of c.spouses) if (BY[cs]?.parents.includes(b))
    return { text: say(`${sexed(c, 'son’s', 'daughter’s')} ${spouseWord(BY[cs])}’s ${sexed(BY[b], 'father', 'mother')}`), path: [a, c.id, cs, b] };
  /* husband or wife of my relative */
  for (const s of BY[b].spouses) {
    const t = BY[s] && blood(a, s);
    if (!t) continue;
    const sp = spouseWord(BY[b]);
    if (t.of) return { text: `${B} is the ${sp} of ${BY[s].name}. ${BY[s].name} is the ${t.of(A)}.`, path: [...t.path, b] };
    const inLaw = { child: sexed(BY[b], 'son', 'daughter'), sibling: sexed(BY[b], 'brother', 'sister') }[t.k];
    return { text: inLaw ? say(`${inLaw}-in-law (${t.term}’s ${sp})`) : `${B} is the ${sp} of ${A}’s ${t.term}, ${BY[s].name}.`, path: [...t.path, b] };
  }
  const path = linkPath(a, b);
  return path ? { text: `${A} and ${B} are connected through marriage.`, path } : { text: `No connection is recorded between ${A} and ${B}.`, path: [] };
}
const stepWord = (from, to) => {
  const p = BY[to];
  return BY[from].parents.includes(to) ? sexed(p, 'Father', 'Mother') : BY[from].spouses.includes(to) ? sexed(p, 'Husband', 'Wife') : sexed(p, 'Son', 'Daughter');
};
/* a number for each person in the chain: one more for each step up, one less for each step down,
   the same for a husband or wife. The lowest generation in the chain is 1. */
export function steps(path) {
  let n = 0;
  const all = path.map((id, i) => {
    if (i) { const from = BY[path[i - 1]]; n += from.parents.includes(id) ? 1 : from.spouses.includes(id) ? 0 : -1; }
    return n;
  });
  const low = Math.min(...all);
  return all.map(x => x - low + 1);
}
/* tells apart two people with the same name */
const hint = p => {
  const f = BY[p.parents[0]], s = BY[p.spouses[0]];
  return f ? sexed(p, 'Son', 'Daughter') + ' of ' + f.name : s ? sexed(p, 'Husband', 'Wife') + ' of ' + s.name : '';
};

/* share: (text, a, b), or null when there is no view link to send */
export function openRelation(a, b, share) {
  const d = document.getElementById('editor');
  const field = (i, label) => `<div class="fld"><label for="rel${i}">${label}</label><input id="rel${i}" type="search" autocomplete="off" placeholder="Type a name"><div class="rel-list" id="relList${i}"></div></div>`;
  d.innerHTML = `<div class="dhead"><h2 id="edTitle">How are we related?</h2><button class="dclose" type="button" aria-label="Close">×</button></div><div class="dbody">
    ${field(0, 'First person')}<div class="rel-swap"><button class="btn ghost" type="button" id="relSwap">Swap</button></div>${field(1, 'Second person')}<div id="relOut" aria-live="polite"></div></div>`;
  const body = d.querySelector('.dbody'), $ = s => body.querySelector(s), pick = ['', ''];
  const show = () => {
    const out = $('#relOut'), [x, y] = pick;
    if (!BY[x] || !BY[y]) { out.innerHTML = ''; return; }
    if (x === y) { out.innerHTML = '<p class="linknote">Pick two different people.</p>'; return; }
    const r = relation(x, y), num = steps(r.path);
    out.innerHTML = `<p class="rel-ans">${esc(r.text)}</p><ol class="rel-path">${r.path.map((id, i) => `<li><span>${i ? stepWord(r.path[i - 1], id) : 'Start'}</span><button type="button" data-go="${esc(id)}">${num[i]}. ${esc(BY[id].name)}</button></li>`).join('')}</ol>
      ${share ? '<button class="btn wa wide" type="button" id="relShare">Share</button>' : ''}`;
    if (share) $('#relShare').onclick = () => share(r.text, x, y);
  };
  const set = (i, id) => { pick[i] = BY[id] ? id : ''; $('#rel' + i).value = BY[id]?.name || ''; $('#relList' + i).innerHTML = ''; };
  for (const i of [0, 1]) $('#rel' + i).oninput = e => {
    pick[i] = '';
    show();
    const words = e.target.value.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = words.length ? P.filter(p => words.every(w => p.name.toLowerCase().includes(w))).slice(0, 6) : [];
    $('#relList' + i).innerHTML = hits.map(p => `<button type="button" data-pick="${esc(p.id)}"><b>${esc(p.name)}</b><span>${esc(hint(p))}</span></button>`).join('') || (words.length ? '<p class="linknote">No one found.</p>' : '');
  };
  body.onclick = e => {
    const chosen = e.target.closest('[data-pick]'), to = e.target.closest('[data-go]');
    if (chosen) { set(+chosen.parentNode.id.slice(-1), chosen.dataset.pick); show(); }
    if (to) { d.close(); location.hash = '#/p/' + to.dataset.go; }
  };
  $('#relSwap').onclick = () => {
    const names = [$('#rel0').value, $('#rel1').value];
    pick.reverse();
    $('#rel0').value = names[1]; $('#rel1').value = names[0];
    $('#relList0').innerHTML = $('#relList1').innerHTML = '';
    show();
  };
  d.querySelector('.dclose').onclick = () => d.close();
  set(0, a); set(1, b); show();
  if (!d.open) d.showModal();
}
