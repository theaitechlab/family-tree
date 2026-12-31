/* First name and family name: used only in the add and edit forms. Everywhere else shows the full name. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tidy = s => String(s ?? '').trim().replace(/\s+/g, ' ');

/* what to fill in for a person who has no family name saved yet */
function split(p) {
  if (!p) return { first: '', family: '', inName: true };
  if (p.family) return p;
  return { first: p.name, family: '', inName: false };
}

export function nameFields(p) {
  const x = split(p);
  return `<div class="fld"><label for="nFirst">First name</label><input id="nFirst" type="text" maxlength="79" autocomplete="off" value="${esc(x.first)}"></div>
    <div class="fld"><label for="nFamily">Family name</label><input id="nFamily" type="text" maxlength="40" autocomplete="off" value="${esc(x.family)}">
    <label class="chk"><input type="checkbox" id="nIn"${x.inName ? ' checked' : ''}> Show after first name</label></div>
    <p class="linknote" id="nShown" aria-live="polite"></p>`;
}

export function readName(form) {
  const first = tidy(form.querySelector('#nFirst').value), family = tidy(form.querySelector('#nFamily').value);
  const inName = form.querySelector('#nIn').checked;
  return { first, family, inName, name: inName ? tidy(first + ' ' + family) : first };
}

export const missing = n => !n.first ? 'Enter a first name.' : !n.family ? 'Enter a family name. If you don’t know it, type Unknown and untick the box.' : '';

export function bindName(form) {
  const show = () => { const n = readName(form).name; form.querySelector('#nShown').textContent = n ? 'Will appear as: ' + n : ''; };
  form.addEventListener('input', show);
  form.addEventListener('change', show);
  form.addEventListener('reset', () => setTimeout(show));
  show();
}
