/* day and month of birth, the "show year" tick, and horoscope details. The year stays in "born". */
const int = (v, max) => Number.isInteger(v) && v >= 1 && v <= max;

/* Only the keys that were sent are returned. null means "remove it". Time and place are taken only when the owner has turned them on. */
export function birth(b, born, horoscope) {
  const x = {};
  if (b?.bday !== undefined || b?.bmonth !== undefined) {
    const d = b.bday ?? null, m = b.bmonth ?? null;
    if (m != null && (!int(m, 12) || born == null)) return { error: 'Enter a month from 1 to 12, with the year of birth.' };
    if (d != null) {
      if (m == null || !int(d, new Date(Date.UTC(born, m, 0)).getUTCDate())) return { error: 'Check the day of birth. It needs a month and year.' };
    }
    if (m != null && Date.UTC(born, m - 1, d ?? 1) > Date.now()) return { error: 'The date of birth can’t be in the future.' };
    Object.assign(x, { bday: d, bmonth: m });
  }
  if (b?.showBorn !== undefined) x.showBorn = b.showBorn === false ? false : null;
  if (horoscope && b?.btime !== undefined) {
    const time = String(b.btime || '');
    if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: 'Check the time of birth.' };
    Object.assign(x, { btime: time || null, bapprox: time && b.bapprox === true ? true : null });
  }
  if (horoscope && b?.bplace !== undefined) x.bplace = String(b.bplace || '').trim().slice(0, 120) || null;
  return { data: x };
}
/* drops the empty ones, for a new record */
export const filled = x => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== null));
