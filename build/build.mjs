#!/usr/bin/env node
// Static site generator. Zero dependencies; Node 22 or later.
// Usage: node build/build.mjs [--out <dir>] [--data <dir>] [--langs <a,b>] [--strict] [--today <YYYY-MM-DD>]

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadData, DataError } from './lib/load.mjs';
import { loadI18n, loadLanguages, forLang, PAGE_SLUGS } from './lib/i18n.mjs';
import { makeFormatter, intlProblems } from './lib/format.mjs';
import { isIsoDate } from './lib/format.mjs';
import { buildCalendar, verifiedKeyDates, mergeCityCounty } from './lib/ics.mjs';
import { layout } from '../src/templates/layout.mjs';
import { sourceRegistry, codeText, officeTitleText, jurName, contestLabel, svOk, isUrl, isCity } from '../src/templates/parts.mjs';
import { jurisdictionPage } from '../src/templates/jurisdiction.mjs';
import { homePage, placesPage, mdPage, notFoundBody, rootPage, PAGE_TYPES } from '../src/templates/pages.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONSENT_MODES = new Set(['none', 'notice', 'opt-in']);
export const ISSUE_TEMPLATES = { error: 'data-error.yml', translation: 'translation-error.yml' };

export function parseArgs(argv) {
  const args = { out: 'dist', data: 'data', langs: null, strict: false, today: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') args.out = argv[++i];
    else if (a === '--data') args.data = argv[++i];
    else if (a === '--langs') args.langs = String(argv[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--strict') args.strict = true;
    else if (a === '--today') {
      args.today = argv[++i];
      if (!isIsoDate(args.today)) throw new Error('--today needs a date YYYY-MM-DD');
    }
    else if (a === '--help' || a === '-h') args.help = true;
    else throw new Error(`unknown argument: ${a}`);
  }
  return args;
}

function readJson(p) { return JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); }

// Site config with environment overrides (plan 5.10). `overrides` replaces
// config/site.json values before the environment is applied (tests use it).
export function loadSite(env = process.env, warnings = [], overrides = {}) {
  const site = { ...readJson(join(ROOT, 'config', 'site.json')), ...overrides };
  site.analytics = { collector_url: '', consent_mode: 'none', retention_months: 24, min_cell: 10, ...(site.analytics || {}) };
  if (env.SITE_BASE_URL) site.base_url = env.SITE_BASE_URL;
  if (env.GITHUB_REPOSITORY && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(env.GITHUB_REPOSITORY)) site.repo_url = `https://github.com/${env.GITHUB_REPOSITORY}`;
  if (env.ANALYTICS_COLLECTOR_URL !== undefined && env.ANALYTICS_COLLECTOR_URL !== '') site.analytics.collector_url = env.ANALYTICS_COLLECTOR_URL;
  if (env.ANALYTICS_CONSENT_MODE) site.analytics.consent_mode = env.ANALYTICS_CONSENT_MODE;
  if (site.base_url && !site.base_url.endsWith('/')) site.base_url += '/';
  if (site.base_url && !/^https?:\/\//.test(site.base_url)) { warnings.push(`base_url ignored (not http/https): ${site.base_url}`); site.base_url = ''; }
  site.repo_url = (site.repo_url || '').replace(/\/+$/, '');
  if (site.repo_url && !/^https:\/\//.test(site.repo_url)) { warnings.push('repo_url ignored (not https)'); site.repo_url = ''; }
  if (!CONSENT_MODES.has(site.analytics.consent_mode)) {
    warnings.push(`unknown consent_mode "${site.analytics.consent_mode}"; using "none"`);
    site.analytics.consent_mode = 'none';
  }
  site.collectorOrigin = '';
  if (site.analytics.collector_url) {
    try {
      const u = new URL(site.analytics.collector_url);
      if (u.protocol !== 'https:') throw new Error('collector must use https');
      site.analytics.collector_url = u.href.replace(/\/+$/, '');
      site.collectorOrigin = u.origin;
    } catch (e) {
      warnings.push(`collector_url disabled: ${e.message}`);
      site.analytics.collector_url = '';
    }
  }
  if (!site.repo_url) warnings.push('repo_url is empty: report-an-error links are omitted (set GITHUB_REPOSITORY)');
  return site;
}

function buildDateFrom(env) {
  const epoch = Number(env.SOURCE_DATE_EPOCH);
  const d = Number.isFinite(epoch) && env.SOURCE_DATE_EPOCH ? new Date(epoch * 1000) : new Date();
  return { stamp: d, date: d.toISOString().slice(0, 10) };
}

function write(out, rel, content) {
  const p = join(out, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
}

// Only clear a directory that holds a previous build (or nothing).
function prepareOut(out) {
  if (!existsSync(out)) { mkdirSync(out, { recursive: true }); return; }
  const entries = readdirSync(out);
  if (!entries.length) return;
  if (!entries.includes('i18n-report.json') || !entries.includes('.nojekyll')) {
    throw new Error(`refusing to clear ${out}: it is not empty and does not look like a previous build`);
  }
  for (const e of entries) rmSync(join(out, e), { recursive: true, force: true });
}

export function markerCss() {
  const rules = [];
  for (let i = 0; i <= 40; i++) rules.push(`.ix-p${i} { inset-inline-start: ${(i * 2.5).toFixed(1)}%; }`);
  return `\n/* Index marker positions (generated): value 1.0-5.0 in steps of 0.1 */\n${rules.join('\n')}\n`;
}

function officialFor(site, vo, st) {
  const o = vo && vo.election_office;
  if (o && svOk(o.url) && isUrl(o.url.v)) return { url: o.url.v, name: o.name_en || o.url.v, kind: 'election_office' };
  const s = st && st.state_election_office;
  if (s && svOk(s.url) && isUrl(s.url.v)) return { url: s.url.v, name: s.name_en || s.url.v, kind: 'state_office' };
  return null;
}

// Calendar events for one jurisdiction's verified key dates (plan section 11).
function icsEvents(ctx, j, st, el, vo) {
  const { L, site } = ctx;
  const office = officeTitleText(ctx, j, st);
  const name = jurName(j);
  const official = officialFor(site, vo, st);
  const contests = new Map(((el && el.next_election && el.next_election.contests) || []).map((c) => [c.contest_id, c]));
  return verifiedKeyDates(el).map((k) => {
    const srcUrl = (k.date.src || []).map((id) => (el.sources || []).find((s) => s.id === id)).find((s) => s && s.tier === 'official' && isUrl(s.url));
    const lines = [];
    if (contests.has(k.contest_id)) lines.push(contestLabel(ctx, contests.get(k.contest_id)));
    if (k.time_local) lines.push(L.text('cal.desc_time', { time: ctx.fmt.time(k.time_local) }));
    if (k.note_code) lines.push(codeText(ctx, 'note', k.note_code));
    if (official) lines.push(L.text('cal.desc_office', { url: official.url }));
    lines.push(L.text('cal.desc_change'));
    return {
      uid: `${k.id}@${site.uid_suffix}`,
      sequence: k.rev,
      date: k.date.v,
      summary: L.text('cal.event_summary', { event: codeText(ctx, 'kind', k.kind), office, jurisdiction: name }),
      description: lines.join('\n'),
      url: srcUrl ? srcUrl.url : official ? official.url : null,
    };
  });
}

// The parent county-level record of a city, with its files (plan-round3 2.5, 2.6).
export function parentOf(data, j) {
  if (!isCity(j)) return null;
  const p = data.byId && data.byId.get(j.parent_id);
  if (!p || isCity(p)) return null;
  return { j: p, st: data.states[p.state] || null, el: data.elections.get(p.id) || null, vo: data.voting.get(p.id) || null };
}

// A county feed holds its own events. A city feed adds the parent county's
// events unchanged (same UID, SEQUENCE and SUMMARY), sorted by date with the
// city's events first on the same day (plan-round3 2.6).
function icsFor(ctx, el, vo) {
  const { L, j, st, site } = ctx;
  let events = icsEvents(ctx, j, st, el, vo);
  if (ctx.parent) events = mergeCityCounty(events, icsEvents(ctx, ctx.parent.j, ctx.parent.st, ctx.parent.el, ctx.parent.vo));
  return buildCalendar({
    prodid: `-//${site.uid_suffix}//${L.code}//EN`,
    name: ctx.calName,
    stamp: ctx.stamp,
    events,
  });
}

export function calendarName(ctx, j, st) {
  if (isCity(j)) return ctx.L.text('cal.name_city', { city: j.name_en || jurName(j) });
  return ctx.L.text('cal.name', { office: officeTitleText(ctx, j, st), jurisdiction: jurName(j) });
}

export function build(opts = {}, env = process.env) {
  const warnings = [];
  const out = resolve(opts.out || 'dist');
  const dataDir = resolve(opts.data || 'data');
  const site = loadSite(env, warnings, opts.siteOverrides);
  const allLangs = opts.languages || loadLanguages(ROOT);
  for (const l of allLangs) {
    const problems = intlProblems(l);
    if (problems.length) throw new Error(`config/languages.json ${l.code}: ${problems.join('; ')}`);
  }
  let languages = allLangs;
  if (opts.langs && opts.langs.length) {
    const unknown = opts.langs.filter((c) => !allLangs.some((l) => l.code === c));
    if (unknown.length) throw new Error(`unknown language code(s): ${unknown.join(', ')}`);
    languages = allLangs.filter((l) => opts.langs.includes(l.code));
  }
  const { stamp, date: buildDate } = buildDateFrom(env);
  // The date that decides what is current, for example whether an elected
  // winner has taken office (plan-round3 3.2). Defaults to the build date (UTC).
  if (opts.today !== undefined && opts.today !== null && !isIsoDate(opts.today)) throw new Error('--today needs a date YYYY-MM-DD');
  const today = opts.today || buildDate;
  const data = loadData(dataDir);
  warnings.push(...data.warnings);
  const I = loadI18n({ root: ROOT, dataDir, languages });

  prepareOut(out);
  const pages = [];
  const emit = (rel, content) => { write(out, rel, content); if (rel.endsWith('.html')) pages.push(rel); };

  for (const lang of languages) {
    const L = forLang(I, lang);
    const fmt = makeFormatter(lang);
    const mk = (pagePath, extra = {}) => {
      const depth = 1 + pagePath.split('/').filter(Boolean).length;
      const root = '../'.repeat(depth);
      return {
        L, fmt, site, data, languages, allLanguages: allLangs, buildDate, today, stamp, pagePath, root,
        link: (p) => `${root}${lang.code}/${p}`,
        asset: (n) => `${root}assets/${n}`,
        issueUrl: (kind, title) => `${site.repo_url}/issues/new?template=${ISSUE_TEMPLATES[kind]}&title=${encodeURIComponent(title)}`,
        S: sourceRegistry(), official: null, ...extra,
      };
    };
    const page = (pagePath, pageType, result, jid) => {
      const ctx = result.ctx;
      emit(`${lang.code}/${pagePath}index.html`, layout(ctx, { title: result.title, pageType, jid, body: result.body }));
    };

    let ctx = mk('');
    page('', 'home', { ...homePage(ctx), ctx });
    ctx = mk('places/');
    page('places/', 'places', { ...placesPage(ctx), ctx });
    for (const slug of PAGE_SLUGS) {
      ctx = mk(`${slug}/`);
      page(`${slug}/`, PAGE_TYPES[slug], { ...mdPage(ctx, slug), ctx });
    }
    for (const j of data.jurisdictions) {
      const st = data.states[j.state] || null;
      const el = data.elections.get(j.id) || null;
      const vo = data.voting.get(j.id) || null;
      const ca = data.candidates.get(j.id) || null;
      const parent = parentOf(data, j);
      const verifiedCount = verifiedKeyDates(el).length + (parent ? verifiedKeyDates(parent.el).length : 0);
      ctx = mk(`j/${j.id}/`, { j, st, el, vo, ca, parent, official: officialFor(site, vo, st), verifiedCount });
      ctx.calName = calendarName(ctx, j, st);
      page(`j/${j.id}/`, 'jurisdiction', { ...jurisdictionPage(ctx), ctx }, j.id);
      write(out, `cal/${lang.code}/${j.id}.ics`, icsFor(ctx, el, vo));
    }
  }

  // Root redirect, 404 and static files use English.
  const en = allLangs.find((l) => l.code === 'en');
  const Len = forLang(I, en);
  const fmtEn = makeFormatter(en);
  const baseCtx = (root, pagePath) => ({
    L: Len, fmt: fmtEn, site, data, languages, allLanguages: allLangs, buildDate, today, stamp, pagePath, root,
    link: (p) => `${root}${languages.some((l) => l.code === 'en') ? 'en' : languages[0].code}/${p}`,
    asset: (n) => `${root}assets/${n}`,
    issueUrl: (kind, title) => `${site.repo_url}/issues/new?template=${ISSUE_TEMPLATES[kind]}&title=${encodeURIComponent(title)}`,
    S: sourceRegistry(), official: null,
  });
  emit('index.html', rootPage(baseCtx('', '')));
  // GitHub Pages serves 404.html at any depth: use absolute same-origin URLs when the base URL is known.
  const nfCtx = baseCtx(site.base_url || '', '');
  emit('404.html', layout(nfCtx, { title: Len.text('notfound.title'), pageType: 'not_found', body: notFoundBody(nfCtx) }));

  mkdirSync(join(out, 'assets'), { recursive: true });
  for (const f of ['site.js', 'analytics.js', 'lang-redirect.js']) copyFileSync(join(ROOT, 'src', 'assets', f), join(out, 'assets', f));
  writeFileSync(join(out, 'assets', 'site.css'), readFileSync(join(ROOT, 'src', 'assets', 'site.css'), 'utf8') + markerCss());

  write(out, '.nojekyll', '');
  write(out, 'robots.txt', `User-agent: *\nAllow: /\n${site.base_url ? `Sitemap: ${site.base_url}sitemap.xml\n` : ''}`);
  if (site.base_url) {
    const urls = pages.filter((p) => !['index.html', '404.html'].includes(p)).map((p) => p.replace(/index\.html$/, ''));
    const byPath = new Map();
    for (const u of urls) {
      const rest = u.slice(u.indexOf('/') + 1);
      if (!byPath.has(rest)) byPath.set(rest, []);
      byPath.get(rest).push(u);
    }
    const xmlEsc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const body = urls.map((u) => {
      const rest = u.slice(u.indexOf('/') + 1);
      const alts = languages.map((l) => `    <xhtml:link rel="alternate" hreflang="${l.bcp47}" href="${xmlEsc(site.base_url + l.code + '/' + rest)}"/>`).join('\n');
      return `  <url>\n    <loc>${xmlEsc(site.base_url + u)}</loc>\n    <lastmod>${buildDate}</lastmod>\n${alts}\n  </url>`;
    }).join('\n');
    write(out, 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}\n</urlset>\n`);
  }

  const report = {
    built: buildDate,
    ...(today !== buildDate ? { today } : {}),
    languages_built: languages.map((l) => l.code),
    en_missing_keys: [...I.enMissing].sort(),
    languages: Object.fromEntries(languages.map((l) => [l.code, I.report.languages[l.code]])),
  };
  write(out, 'i18n-report.json', JSON.stringify(report, null, 2) + '\n');

  if (report.en_missing_keys.length) warnings.push(`English ui.json lacks keys used by templates: ${report.en_missing_keys.join(', ')}`);
  const incomplete = languages.filter((l) => {
    const r = I.report.languages[l.code];
    return r.missing_keys.length || r.stale_keys.length || r.missing_pages.length || r.stale_pages.length || r.rubric === 'missing' || r.rubric === 'stale';
  }).map((l) => l.code);
  if (incomplete.length) warnings.push(`translations missing or stale (English fallback used): ${incomplete.join(', ')}; see i18n-report.json`);
  const strictFail = opts.strict && (incomplete.length > 0 || report.en_missing_keys.length > 0);
  return { out, pages, warnings, report, strictFail, site };
}

function main() {
  let args;
  try { args = parseArgs(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(2); }
  if (args.help) {
    console.log('node build/build.mjs [--out <dir>] [--data <dir>] [--langs <a,b>] [--strict] [--today <YYYY-MM-DD>]');
    return;
  }
  try {
    const res = build(args);
    for (const w of res.warnings) console.warn(`warning: ${w}`);
    console.log(`built ${res.pages.length} HTML pages into ${res.out}`);
    if (res.strictFail) { console.error('strict mode: failing because of missing or stale translations'); process.exit(1); }
  } catch (e) {
    console.error(`build failed: ${e instanceof DataError ? e.message : e.stack || e.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
