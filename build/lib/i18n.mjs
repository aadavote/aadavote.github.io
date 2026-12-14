// i18n: UI strings, long-form pages and rubric translations with English
// fallback and staleness detection (plan sections 5.11, 9.4 and 16).

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { esc, raw, Raw } from './render.mjs';
import { formatLocale } from './format.mjs';

export const PAGE_SLUGS = ['methodology', 'privacy', 'about', 'not-covered'];
export const PLURAL_CATS = ['zero', 'one', 'two', 'few', 'many', 'other'];
// {{placeholders}} the long-form pages may use; src/templates/pages.mjs fills them.
export const PAGE_PLACEHOLDERS = [
  'acs_period', 'consent_mode', 'excluded_list', 'jurisdiction_count', 'language_list', 'min_cell', 'report_links',
  'retention_months', 'rubric', 'stats_status', 'stats_toggle', 'translation_count', 'upcoming_months',
];

export function sha8(input) {
  return createHash('sha1').update(input).digest('hex').slice(0, 8);
}
export function lf(s) { return String(s).replace(/\r\n?/g, '\n'); }
export function hashUi(s) { return sha8(Buffer.from(String(s), 'utf8')); }
export function hashPage(md) { return sha8(Buffer.from(lf(md), 'utf8')); }
// data/rubric.json bytes; CRLF is normalised to LF so checkouts on any OS agree.
export function hashRubric(text) { return sha8(Buffer.from(lf(text), 'utf8')); }

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
}

export function placeholdersOf(s) {
  return [...String(s).matchAll(/\{([a-z0-9_]+)\}/gi)].map((m) => m[1]).sort();
}

// Base key of a plural variant (x.y.one -> x.y), or null.
export function pluralBase(key) {
  const m = /^(.*)\.(zero|one|two|few|many|other)$/.exec(key);
  return m ? m[1] : null;
}

// English source string a translated key must be compared against.
export function englishFor(en, key) {
  if (Object.prototype.hasOwnProperty.call(en, key)) return en[key];
  const base = pluralBase(key);
  if (base && Object.prototype.hasOwnProperty.call(en, base + '.other')) return en[base + '.other'];
  return undefined;
}

export function loadLanguages(root) {
  return readJson(join(root, 'config', 'languages.json')).languages;
}

// Load every language's i18n files and compute missing / stale entries.
export function loadI18n({ root, dataDir, languages }) {
  const enDir = join(root, 'i18n', 'en');
  const en = readJson(join(enDir, 'ui.json'));
  const enPages = {};
  for (const slug of PAGE_SLUGS) {
    const p = join(enDir, 'pages', slug + '.md');
    enPages[slug] = existsSync(p) ? lf(readFileSync(p, 'utf8')) : null;
  }
  const rubricPath = dataDir ? join(dataDir, 'rubric.json') : null;
  const rubricText = rubricPath && existsSync(rubricPath) ? readFileSync(rubricPath, 'utf8') : null;
  const rubricEn = rubricText ? JSON.parse(rubricText) : null;
  const rubricHash = rubricText ? hashRubric(rubricText) : null;

  const langs = {};
  const report = { generated_from: 'i18n/en', languages: {} };
  for (const L of languages) {
    const dir = join(root, 'i18n', L.code);
    const entry = { ui: {}, pages: {}, rubric: null, stale: new Set(), stalePages: new Set(), rubricStale: false };
    const rep = { missing_keys: [], stale_keys: [], unchecked_keys: [], missing_pages: [], stale_pages: [], rubric: 'n/a', coverage: 1 };
    if (L.code !== 'en') {
      const uiPath = join(dir, 'ui.json');
      const statePath = join(dir, 'state.json');
      entry.ui = existsSync(uiPath) ? readJson(uiPath) : {};
      const state = existsSync(statePath) ? readJson(statePath) : { ui: {}, pages: {}, rubric: null };
      const stUi = state.ui || {};
      for (const key of Object.keys(en)) {
        const base = pluralBase(key);
        const present = Object.prototype.hasOwnProperty.call(entry.ui, key) ||
          (base && Object.prototype.hasOwnProperty.call(entry.ui, base + '.other'));
        if (!present) { rep.missing_keys.push(key); continue; }
      }
      for (const key of Object.keys(entry.ui)) {
        const src = englishFor(en, key);
        if (src === undefined) continue;
        if (!stUi[key]) rep.unchecked_keys.push(key);
        else if (stUi[key] !== hashUi(src)) { entry.stale.add(key); rep.stale_keys.push(key); }
      }
      for (const slug of PAGE_SLUGS) {
        const p = join(dir, 'pages', slug + '.md');
        if (!existsSync(p)) { rep.missing_pages.push(slug); continue; }
        entry.pages[slug] = lf(readFileSync(p, 'utf8'));
        const h = state.pages && state.pages[slug];
        if (h && enPages[slug] !== null && h !== hashPage(enPages[slug])) { entry.stalePages.add(slug); rep.stale_pages.push(slug); }
      }
      const rp = join(dir, 'rubric.json');
      if (rubricEn) {
        if (!existsSync(rp)) rep.rubric = 'missing';
        else {
          entry.rubric = readJson(rp);
          if (state.rubric && state.rubric !== rubricHash) { entry.rubricStale = true; rep.rubric = 'stale'; }
          else rep.rubric = 'ok';
        }
      }
      const total = Object.keys(en).length;
      rep.coverage = total ? +((total - rep.missing_keys.length - rep.stale_keys.length) / total).toFixed(4) : 1;
      rep.missing_keys.sort(); rep.stale_keys.sort(); rep.unchecked_keys.sort();
    }
    langs[L.code] = entry;
    report.languages[L.code] = rep;
  }
  return { en, enPages, rubricEn, rubricHash, langs, report, languages, enMissing: new Set() };
}

function fill(template, params, escapeFn) {
  return String(template).split(/(\{[a-z0-9_]+\})/gi).map((part) => {
    const m = /^\{([a-z0-9_]+)\}$/i.exec(part);
    if (!m) return escapeFn(part);
    const v = params ? params[m[1]] : undefined;
    if (v === undefined || v === null) return escapeFn(part);
    if (v instanceof Raw) return escapeFn === esc ? v.s : v.s.replace(/<[^>]*>/g, '');
    return escapeFn(String(v));
  }).join('');
}

const identity = (s) => s;

// Accessor bound to one language.
export function forLang(I, L) {
  const code = L.code;
  const entry = I.langs[code] || { ui: {}, pages: {}, stale: new Set(), stalePages: new Set() };
  const isEn = code === 'en';
  // format_locale (plan-round2 3.2) so languages without ICU data get a fixed rule set.
  const rules = new Intl.PluralRules(formatLocale(L));
  const rulesEn = new Intl.PluralRules('en');

  function lookup(key) {
    if (!isEn && Object.prototype.hasOwnProperty.call(entry.ui, key) && !entry.stale.has(key)) {
      return { s: entry.ui[key], fallback: false };
    }
    if (Object.prototype.hasOwnProperty.call(I.en, key)) return { s: I.en[key], fallback: !isEn };
    I.enMissing.add(key);
    return { s: key, fallback: !isEn };
  }

  function wrap(htmlStr, fallback) {
    return fallback ? `<span lang="en" dir="ltr">${htmlStr}</span>` : htmlStr;
  }

  const api = {
    code, bcp47: L.bcp47, dir: L.dir, isEn, formatLocale: formatLocale(L),
    has(key) { return Object.prototype.hasOwnProperty.call(I.en, key); },
    // HTML-safe string, English fallback wrapped in a span.
    t(key, params) {
      const { s, fallback } = lookup(key);
      return raw(wrap(fill(s, params, esc), fallback));
    },
    // Plain text (for ICS, attributes and titles).
    text(key, params) {
      return fill(lookup(key).s, params, identity);
    },
    pluralKey(key, n) {
      const usableTr = (k) => Object.prototype.hasOwnProperty.call(entry.ui, k) && !entry.stale.has(k);
      if (!isEn) {
        const cat = rules.select(n);
        if (usableTr(`${key}.${cat}`)) return `${key}.${cat}`;
        if (usableTr(`${key}.other`)) return `${key}.other`;
      }
      const enCat = rulesEn.select(n);
      return Object.prototype.hasOwnProperty.call(I.en, `${key}.${enCat}`) ? `${key}.${enCat}` : `${key}.other`;
    },
    tp(key, n, params) { return api.t(api.pluralKey(key, n), params); },
    textp(key, n, params) { return api.text(api.pluralKey(key, n), params); },
    // Long-form page: {md, fallback}
    page(slug) {
      if (!isEn && entry.pages[slug] && !entry.stalePages.has(slug)) return { md: entry.pages[slug], fallback: false };
      return { md: I.enPages[slug], fallback: !isEn };
    },
    // Rubric field with fallback: obj is the English dimension object, tr the translated one.
    rubric() {
      const en = I.rubricEn;
      if (!en) return null;
      const tr = !isEn && entry.rubric && !entry.rubricStale ? entry.rubric : null;
      const pick = (enVal, trVal) => {
        if (trVal !== undefined && trVal !== null && trVal !== '') return { s: trVal, fallback: false };
        return { s: enVal, fallback: !isEn };
      };
      const trDims = new Map(((tr && tr.dimensions) || []).map((d) => [d.code, d]));
      return {
        version: en.rubric_version,
        scale: {
          min: en.scale.min, max: en.scale.max,
          label_min: pick(en.scale.label_min_en, tr && tr.scale && tr.scale.label_min),
          label_max: pick(en.scale.label_max_en, tr && tr.scale && tr.scale.label_max),
        },
        dimensions: en.dimensions.map((d) => {
          const t = trDims.get(d.code) || {};
          const anchors = {};
          for (const k of Object.keys(d.anchors_en || {})) anchors[k] = pick(d.anchors_en[k], t.anchors && t.anchors[k]);
          return { code: d.code, group: d.group, applies: d.applies,
            name: pick(d.name_en, t.name), question: pick(d.question_en, t.question), anchors };
        }),
        evidence_rules: (en.evidence_rules_en || []).map((r, i) => pick(r, tr && tr.evidence_rules && tr.evidence_rules[i])),
        confidence_rules: Object.fromEntries(Object.entries(en.confidence_rules_en || {}).map(([k, v]) =>
          [k, pick(v, tr && tr.confidence_rules && tr.confidence_rules[k])])),
      };
    },
    // Wrap a {s, fallback} pair as HTML.
    pickHtml(p) { return raw(wrap(esc(p.s), p.fallback)); },
    // Text from a {lang: text} map with English fallback (evidence and score summaries).
    fromMap(map) {
      if (!map) return null;
      if (!isEn && map[code]) return raw(esc(map[code]));
      if (map.en) return raw(wrap(esc(map.en), !isEn));
      return null;
    },
  };
  return api;
}

export function listLangDirs(root) {
  const d = join(root, 'i18n');
  return existsSync(d) ? readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [];
}
