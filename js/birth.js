/* date, time and place of birth in the add and edit forms (owner and editors only) */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let horoscope = false;
export const setHoroscope = on => { horoscope = !!on; };

const box = (id, label, type, value, more = '') => `<div class="fld"><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(value)}"${more}></div>`;

export const birthFields = p => box('bDay', 'Day of birth (optional)', 'text', p?.bday, ' inputmode="numeric" maxlength="2"')
  + box('bMonth', 'Month of birth (optional, 1 to 12)', 'text', p?.bmonth, ' inputmode="numeric" maxlength="2"')
  + (horoscope ? box('bTime', 'Time of birth (optional)', 'time', p?.btime)
    + `<div class="fld"><label class="chk"><input type="checkbox" id="bApprox"${p?.bapprox ? ' checked' : ''}> Time is approximate</label></div>`
    + box('bPlace', 'Place of birth (town and country, optional)', 'text', p?.bplace, ' maxlength="120"') : '');

export const showBornField = p => `<div class="fld"><label class="chk"><input type="checkbox" id="bShow"${p?.showBorn === false ? '' : ' checked'}> Show year of birth</label></div>`;

export function readBirth(form) {
  const $ = s => form.querySelector(s);
  if (!$('#bDay')) return {};
  const num = s => { const v = $(s).value.trim(); return !v ? null : /^\d+$/.test(v) ? Number(v) : v; };
  const x = { bday: num('#bDay'), bmonth: num('#bMonth'), showBorn: $('#bShow').checked };
  if ($('#bTime')) Object.assign(x, { btime: $('#bTime').value, bapprox: $('#bApprox').checked, bplace: $('#bPlace').value });
  return x;
}
