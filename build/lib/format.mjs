// Intl-based formatting per language, done at build time (plan 9.4 and
// plan-round2 3.2).
//
// Every language uses the Gregorian calendar, because official U.S. election
// notices print Gregorian dates. A language entry may carry an optional
// "intl" object:
//   format_locale         locale for numbers, times, plural rules and language
//                         names (used when Node has no ICU data for the language)
//   months                12 month names, January first
//   weekdays_short        7 short weekday names, Sunday first
//   date_pattern          e.g. "{month} {day}, {year}"
//   date_weekday_pattern  e.g. "{weekday}, {month} {day}, {year}"
// With months, weekdays_short and both patterns present, dates are assembled
// from those values. A locale that Node cannot format falls back to en-US, so
// the output never depends on the build machine's default locale.

export const FALLBACK_LOCALE = 'en-US';
export const INTL_DATE_FIELDS = ['months', 'weekdays_short', 'date_pattern', 'date_weekday_pattern'];

function supported(tag) {
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([tag]).length > 0 && Intl.NumberFormat.supportedLocalesOf([tag]).length > 0;
  } catch {
    return false;
  }
}

// Locale used for numbers, plural rules and language names. Accepts a
// languages.json entry or a bare BCP 47 tag.
export function formatLocale(lang) {
  const entry = typeof lang === 'string' ? { bcp47: lang } : lang || {};
  const want = (entry.intl && entry.intl.format_locale) || entry.bcp47 || FALLBACK_LOCALE;
  return supported(want) ? want : FALLBACK_LOCALE;
}

// The same locale with the Gregorian calendar forced.
export function gregorian(locale) {
  try {
    return new Intl.Locale(locale, { calendar: 'gregory' }).toString();
  } catch {
    return `${locale}-u-ca-gregory`;
  }
}

// Problems with a language entry's "intl" object (empty when it is valid or absent).
export function intlProblems(entry) {
  const out = [];
  const intl = entry && entry.intl;
  if (intl === undefined) return out;
  if (!intl || typeof intl !== 'object' || Array.isArray(intl)) return ['intl must be an object'];
  const known = new Set(['format_locale', ...INTL_DATE_FIELDS]);
  for (const k of Object.keys(intl)) if (!known.has(k)) out.push(`intl.${k} is not a known field`);
  if (intl.format_locale !== undefined) {
    if (typeof intl.format_locale !== 'string' || !supported(intl.format_locale)) out.push(`intl.format_locale ${JSON.stringify(intl.format_locale)} is not a locale Node can format`);
  }
  const present = INTL_DATE_FIELDS.filter((k) => intl[k] !== undefined);
  if (present.length && present.length !== INTL_DATE_FIELDS.length) out.push(`intl needs all of ${INTL_DATE_FIELDS.join(', ')} or none of them`);
  const strings = (a, n) => Array.isArray(a) && a.length === n && a.every((x) => typeof x === 'string' && x.trim());
  if (intl.months !== undefined && !strings(intl.months, 12)) out.push('intl.months must list 12 non-empty names');
  if (intl.weekdays_short !== undefined && !strings(intl.weekdays_short, 7)) out.push('intl.weekdays_short must list 7 non-empty names, Sunday first');
  for (const [k, need] of [['date_pattern', ['{month}', '{day}', '{year}']], ['date_weekday_pattern', ['{weekday}', '{month}', '{day}', '{year}']]]) {
    if (intl[k] === undefined) continue;
    if (typeof intl[k] !== 'string') { out.push(`intl.${k} must be a string`); continue; }
    for (const ph of need) if (!intl[k].includes(ph)) out.push(`intl.${k} lacks ${ph}`);
  }
  return out;
}

export function makeFormatter(lang) {
  const entry = typeof lang === 'string' ? { bcp47: lang } : lang || {};
  const intl = entry.intl || {};
  const loc = formatLocale(entry);
  const cal = gregorian(loc);
  const int = new Intl.NumberFormat(loc, { maximumFractionDigits: 0 });
  const dec1 = new Intl.NumberFormat(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pct1 = new Intl.NumberFormat(loc, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pct2 = new Intl.NumberFormat(loc, { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct0 = new Intl.NumberFormat(loc, { style: 'percent', maximumFractionDigits: 0 });
  const dateLong = new Intl.DateTimeFormat(cal, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const dateWd = new Intl.DateTimeFormat(cal, { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const time = new Intl.DateTimeFormat(cal, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  let names = null;
  try { names = new Intl.DisplayNames([loc, 'en'], { type: 'language' }); } catch { names = null; }
  let lists = null;
  try { lists = new Intl.ListFormat(loc, { style: 'long', type: 'conjunction' }); } catch { lists = null; }
  const yearFmt = new Intl.NumberFormat(loc, { useGrouping: false });
  const custom = INTL_DATE_FIELDS.every((k) => intl[k] !== undefined) && !intlProblems(entry).length;
  const fill = (pattern, d) => pattern
    .replace('{weekday}', intl.weekdays_short[d.getUTCDay()])
    .replace('{month}', intl.months[d.getUTCMonth()])
    .replace('{day}', yearFmt.format(d.getUTCDate()))
    .replace('{year}', yearFmt.format(d.getUTCFullYear()));

  return {
    locale: loc,
    int: (n) => (typeof n === 'number' && Number.isFinite(n) ? int.format(n) : ''),
    dec1: (n) => (typeof n === 'number' && Number.isFinite(n) ? dec1.format(n) : ''),
    year: (n) => (typeof n === 'number' ? yearFmt.format(n) : String(n ?? '')),
    pct: (x) => {
      if (typeof x !== 'number' || !Number.isFinite(x)) return '';
      if (x !== 0 && Math.abs(x) < 0.01) return pct2.format(x);
      return pct1.format(x);
    },
    pct0: (x) => (typeof x === 'number' ? pct0.format(x) : ''),
    date: (iso) => {
      if (!isIsoDate(iso)) return '';
      return custom ? fill(intl.date_pattern, isoToUtc(iso)) : dateLong.format(isoToUtc(iso));
    },
    dateWeekday: (iso) => {
      if (!isIsoDate(iso)) return '';
      return custom ? fill(intl.date_weekday_pattern, isoToUtc(iso)) : dateWd.format(isoToUtc(iso));
    },
    time: (hhmm) => {
      const m = /^(\d{2}):(\d{2})$/.exec(hhmm || '');
      return m ? time.format(Date.UTC(2000, 0, 1, +m[1], +m[2])) : '';
    },
    language: (code) => {
      try { return (names && names.of(code)) || code; } catch { return code; }
    },
    // List of already-rendered strings joined with the locale's conjunction
    // ("a, b and c"). render(sep) escapes the separators.
    list: (items, render = (s) => s) => {
      if (!items.length) return '';
      if (!lists) return items.join(render(', '));
      const marks = items.map((_, i) => `\u0001${i}\u0001`);
      return lists.formatToParts(marks).map((p) => {
        const m = p.type === 'element' ? /^\u0001(\d+)\u0001$/.exec(p.value) : null;
        return m ? items[+m[1]] : render(p.value);
      }).join('');
    },
  };
}

export function isIsoDate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));
}

export function isoToUtc(iso) {
  return new Date(iso + 'T00:00:00Z');
}

export function addDays(iso, n) {
  const d = isoToUtc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function addMonths(iso, n) {
  const d = isoToUtc(iso);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}
