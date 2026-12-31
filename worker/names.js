/* name is what the site shows. first, family and inName are kept beside it, when they agree with it. */
const tidy = s => String(s ?? '').trim().replace(/\s+/g, ' ');

export function names(b) {
  const given = tidy(b?.name).slice(0, 120), first = tidy(b?.first).slice(0, 79), family = tidy(b?.family).slice(0, 40);
  const full = b?.inName === true ? `${first} ${family}` : first;
  if (!first || !family || (given && given !== full)) return { name: given };
  return { name: full, first, family, inName: b.inName === true };
}
