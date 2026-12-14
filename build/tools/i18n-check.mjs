#!/usr/bin/env node
// Translation checker (plan section 16).
// node build/tools/i18n-check.mjs [--lang <code>] [--strict] [--write-state] [--data <dir>]
//
// Checks key alignment, placeholder consistency, the Markdown subset and the
// state.json hashes. Hashes: ui = SHA-1 of the English string's UTF-8 bytes,
// pages = SHA-1 of the English Markdown bytes with LF line endings, rubric =
// SHA-1 of data/rubric.json (line endings normalised to LF); first 8 hex digits.

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PAGE_SLUGS, PAGE_PLACEHOLDERS, PLURAL_CATS, hashUi, hashPage, hashRubric, lf, placeholdersOf, pluralBase, englishFor, loadLanguages,
} from '../lib/i18n.mjs';
import { formatLocale, intlProblems } from '../lib/format.mjs';
import { validate as validateMd, placeholders as mdPlaceholders } from '../lib/md.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function parseArgs(argv) {
  const a = { lang: null, strict: false, writeState: false, data: 'data' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--lang') a.lang = argv[++i];
    else if (argv[i] === '--strict') a.strict = true;
    else if (argv[i] === '--write-state') a.writeState = true;
    else if (argv[i] === '--data') a.data = argv[++i];
    else throw new Error(`unknown argument: ${argv[i]}`);
  }
  return a;
}

function readJson(p) { return JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, '')); }

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// Returns {errors, warnings} for the English source.
export function checkEnglish(root = ROOT) {
  const errors = [];
  const warnings = [];
  const p = join(root, 'i18n', 'en', 'ui.json');
  let en;
  try { en = readJson(p); } catch (e) { return { errors: [`en/ui.json: ${e.message}`], warnings }; }
  for (const [k, v] of Object.entries(en)) {
    if (typeof v !== 'string') errors.push(`en/ui.json: ${k} is not a string`);
    else {
      if (!/^[a-z0-9_]+(\.[A-Za-z0-9_-]+)+$/.test(k)) errors.push(`en/ui.json: key "${k}" does not follow <area>.<name>`);
      const stripped = v.replace(/\{[a-z0-9_]+\}/gi, '');
      if (/[{}]/.test(stripped)) errors.push(`en/ui.json: ${k} has a malformed placeholder`);
      if (/<[a-z!/]/i.test(v)) errors.push(`en/ui.json: ${k} contains HTML`);
    }
  }
  for (const k of Object.keys(en)) {
    const base = pluralBase(k);
    if (base && !Object.prototype.hasOwnProperty.call(en, `${base}.other`)) errors.push(`en/ui.json: plural ${base} lacks .other`);
  }
  for (const slug of PAGE_SLUGS) {
    const mp = join(root, 'i18n', 'en', 'pages', `${slug}.md`);
    if (!existsSync(mp)) { errors.push(`en/pages/${slug}.md is missing`); continue; }
    const md = readFileSync(mp, 'utf8');
    for (const e of validateMd(md)) errors.push(`en/pages/${slug}.md ${e}`);
    for (const ph of new Set(mdPlaceholders(md))) {
      if (!PAGE_PLACEHOLDERS.includes(ph)) errors.push(`en/pages/${slug}.md uses unknown placeholder {{${ph}}} (known: ${PAGE_PLACEHOLDERS.join(', ')})`);
    }
  }
  return { errors, warnings, en };
}

// The languages.json entry for a code ({code, bcp47: code} when there is none).
export function languageEntry(code, root = ROOT) {
  let list = [];
  try { list = loadLanguages(root); } catch { list = []; }
  return list.find((l) => l.code === code) || { code, bcp47: code };
}

// Returns {errors, warnings, stale, missing, state} for one translation.
export function checkLanguage(code, { root = ROOT, dataDir, lang } = {}) {
  const errors = [];
  const warnings = [];
  const entry = lang || languageEntry(code, root);
  for (const p of intlProblems(entry)) errors.push(`config/languages.json ${code}: ${p}`);
  // Plural rules follow format_locale (plan-round2 3.2), as in the build: every
  // plural key needs a variant for each category that locale can select, or .other.
  const locale = formatLocale(entry);
  const categories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
  const missing = [];
  const stale = [];
  const extra = [];
  const enRes = checkEnglish(root);
  const en = enRes.en || {};
  const dir = join(root, 'i18n', code);
  const uiPath = join(dir, 'ui.json');
  let ui = {};
  if (!existsSync(uiPath)) warnings.push(`${code}/ui.json is missing`);
  else {
    try { ui = readJson(uiPath); } catch (e) { errors.push(`${code}/ui.json: ${e.message}`); }
  }
  const statePath = join(dir, 'state.json');
  let state = { ui: {}, pages: {}, rubric: null };
  if (existsSync(statePath)) {
    try { state = readJson(statePath); } catch (e) { errors.push(`${code}/state.json: ${e.message}`); }
  } else if (Object.keys(ui).length) warnings.push(`${code}/state.json is missing: run with --write-state after translating`);

  for (const k of Object.keys(en)) {
    const base = pluralBase(k);
    const present = Object.prototype.hasOwnProperty.call(ui, k) || (base && Object.prototype.hasOwnProperty.call(ui, `${base}.other`));
    if (!present) missing.push(k);
  }
  const bases = new Set(Object.keys(en).map(pluralBase).filter(Boolean));
  for (const b of bases) {
    if (Object.prototype.hasOwnProperty.call(ui, `${b}.other`)) continue;
    const lacking = categories.filter((c) => !Object.prototype.hasOwnProperty.call(ui, `${b}.${c}`));
    if (lacking.length && Object.keys(ui).some((k) => pluralBase(k) === b)) errors.push(`${code}/ui.json: ${b} lacks ${lacking.map((c) => '.' + c).join(', ')} (plural categories for ${locale}) and has no .other`);
  }
  for (const [k, v] of Object.entries(ui)) {
    const src = englishFor(en, k);
    const base = pluralBase(k);
    if (src === undefined || (base && !PLURAL_CATS.includes(k.slice(base.length + 1)))) { extra.push(k); continue; }
    if (typeof v !== 'string') { errors.push(`${code}/ui.json: ${k} is not a string`); continue; }
    if (!same(placeholdersOf(v), placeholdersOf(src))) {
      // Plural variants may omit {n} (e.g. "one" written as a word); other placeholders must match.
      const want = placeholdersOf(src).filter((x) => !(base && x === 'n'));
      const have = placeholdersOf(v).filter((x) => !(base && x === 'n'));
      if (!same(want, have)) errors.push(`${code}/ui.json: ${k} placeholders ${JSON.stringify(placeholdersOf(v))} differ from English ${JSON.stringify(placeholdersOf(src))}`);
    }
    if (/<[a-z!/]/i.test(v)) errors.push(`${code}/ui.json: ${k} contains HTML`);
    const h = state.ui && state.ui[k];
    if (h && h !== hashUi(src)) stale.push(k);
  }
  for (const slug of PAGE_SLUGS) {
    const mp = join(dir, 'pages', `${slug}.md`);
    const enPath = join(root, 'i18n', 'en', 'pages', `${slug}.md`);
    if (!existsSync(mp)) { missing.push(`pages/${slug}`); continue; }
    const md = readFileSync(mp, 'utf8');
    for (const e of validateMd(md)) errors.push(`${code}/pages/${slug}.md ${e}`);
    if (existsSync(enPath)) {
      const enMd = readFileSync(enPath, 'utf8');
      const a = [...new Set(mdPlaceholders(md))].sort();
      const b = [...new Set(mdPlaceholders(enMd))].sort();
      if (!same(a, b)) errors.push(`${code}/pages/${slug}.md placeholders ${JSON.stringify(a)} differ from English ${JSON.stringify(b)}`);
      const h = state.pages && state.pages[slug];
      if (h && h !== hashPage(enMd)) stale.push(`pages/${slug}`);
    }
  }
  const rubricEnPath = dataDir ? join(dataDir, 'rubric.json') : null;
  const rp = join(dir, 'rubric.json');
  if (rubricEnPath && existsSync(rubricEnPath)) {
    const rubricText = readFileSync(rubricEnPath, 'utf8');
    const ren = JSON.parse(rubricText);
    if (!existsSync(rp)) missing.push('rubric');
    else {
      try {
        const rt = readJson(rp);
        const enCodes = (ren.dimensions || []).map((d) => d.code);
        const trCodes = (rt.dimensions || []).map((d) => d.code);
        if (!same(enCodes, trCodes)) errors.push(`${code}/rubric.json: dimension codes ${JSON.stringify(trCodes)} differ from data/rubric.json`);
        for (const d of rt.dimensions || []) {
          const e = (ren.dimensions || []).find((x) => x.code === d.code);
          if (e && !same(Object.keys(d.anchors || {}).sort(), Object.keys(e.anchors_en || {}).sort())) errors.push(`${code}/rubric.json: anchors of ${d.code} differ from English`);
          for (const k of Object.keys(d)) if (k.endsWith('_en')) errors.push(`${code}/rubric.json: ${d.code}.${k} keeps the _en suffix`);
        }
        if (state.rubric && state.rubric !== hashRubric(rubricText)) stale.push('rubric');
      } catch (e) { errors.push(`${code}/rubric.json: ${e.message}`); }
    }
  }
  if (extra.length) warnings.push(`${code}: keys not in English (ignored): ${extra.join(', ')}`);
  return { errors, warnings, missing, stale, extra, ui };
}

// Rewrite <lang>/state.json from the current English source for what the language has.
export function writeState(code, { root = ROOT, dataDir } = {}) {
  const en = readJson(join(root, 'i18n', 'en', 'ui.json'));
  const dir = join(root, 'i18n', code);
  const ui = existsSync(join(dir, 'ui.json')) ? readJson(join(dir, 'ui.json')) : {};
  const state = { ui: {}, pages: {}, rubric: null };
  for (const k of Object.keys(ui).sort()) {
    const src = englishFor(en, k);
    if (src !== undefined) state.ui[k] = hashUi(src);
  }
  for (const slug of PAGE_SLUGS) {
    const enPath = join(root, 'i18n', 'en', 'pages', `${slug}.md`);
    if (existsSync(join(dir, 'pages', `${slug}.md`)) && existsSync(enPath)) state.pages[slug] = hashPage(lf(readFileSync(enPath, 'utf8')));
  }
  const rubricEnPath = dataDir ? join(dataDir, 'rubric.json') : null;
  if (rubricEnPath && existsSync(rubricEnPath) && existsSync(join(dir, 'rubric.json'))) state.rubric = hashRubric(readFileSync(rubricEnPath, 'utf8'));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'state.json'), JSON.stringify(state, null, 2) + '\n');
  return state;
}

function main() {
  let args;
  try { args = parseArgs(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(2); }
  const dataDir = resolve(ROOT, args.data);
  const languages = loadLanguages(ROOT).map((l) => l.code);
  if (args.lang && !languages.includes(args.lang)) { console.error(`unknown language: ${args.lang}`); process.exit(2); }
  const targets = args.lang ? [args.lang] : languages;
  let failed = false;
  for (const code of targets) {
    if (code === 'en') {
      const r = checkEnglish(ROOT);
      for (const w of r.warnings) console.warn(`warning: ${w}`);
      for (const e of r.errors) console.error(`error: ${e}`);
      if (r.errors.length || (args.strict && r.warnings.length)) failed = true;
      console.log(`en: ${Object.keys(r.en || {}).length} keys, ${r.errors.length} errors`);
      continue;
    }
    if (args.writeState) {
      writeState(code, { root: ROOT, dataDir });
      console.log(`${code}: state.json written`);
    }
    const r = checkLanguage(code, { root: ROOT, dataDir });
    for (const w of r.warnings) console.warn(`warning: ${w}`);
    for (const e of r.errors) console.error(`error: ${e}`);
    const loc = formatLocale(languageEntry(code, ROOT));
    console.log(`${code}: ${r.missing.length} missing, ${r.stale.length} stale, ${r.errors.length} errors${loc.toLowerCase() !== code ? ` (format locale ${loc})` : ''}`);
    if (r.errors.length) failed = true;
    if (args.strict && (r.missing.length || r.stale.length || r.extra.length)) failed = true;
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
