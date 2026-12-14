// Round-two site changes (docs/plan-round2.md sections 2 to 4): the new name,
// Gregorian dates and the optional "intl" language field, language aliases,
// the About page language list, coverage levels and the language switcher.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from '../build/build.mjs';
import { makeFormatter, formatLocale, intlProblems } from '../build/lib/format.mjs';
import { checkEnglish, checkLanguage } from '../build/tools/i18n-check.mjs';
import { officialLanguageMatches } from '../src/templates/jurisdiction.mjs';
import { mapLang } from '../src/assets/lang-redirect.js';
import { shouldCloseSwitcher } from '../src/assets/site.js';
import { fixtureBuild, read, walk, rel, FIXTURES, ROOT, EPOCH, NO_SITE_URLS } from './helpers.mjs';

const made = [];
process.on('exit', () => { for (const d of made) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ignore */ } } });
const tmp = (prefix) => { const d = mkdtempSync(join(tmpdir(), prefix)); made.push(d); return d; };
const languages = JSON.parse(readFileSync(join(ROOT, 'config', 'languages.json'), 'utf8')).languages;
const ui = (code) => JSON.parse(readFileSync(join(ROOT, 'i18n', code, 'ui.json'), 'utf8'));
const sectionOf = (s, id) => { const at = s.indexOf(`<section id="${id}"`); return s.slice(at, s.indexOf('</section>', at)); };

// Site names before round two; none may remain anywhere a reader sees them.
const OLD_NAMES = {
  en: 'District Attorney Election Guide', es: 'Guía electoral de Fiscales de Distrito', 'zh-hans': '地区检察官选举指南',
  'zh-hant': '地區檢察官選舉指南', ko: '지방검사장 선거 안내서', ja: '地区検事選挙ガイド', vi: 'Hướng dẫn bầu cử Biện lý Quận',
  fil: 'Gabay sa Halalan ng District Attorney', hi: 'जिला अटॉर्नी चुनाव मार्गदर्शिका', bn: 'জেলা অ্যাটর্নি নির্বাচন নির্দেশিকা',
  pa: 'ਜ਼ਿਲ੍ਹਾ ਅਟਾਰਨੀ ਚੋਣ ਗਾਈਡ', gu: 'ડિસ્ટ્રિક્ટ એટર્ની ચૂંટણી માર્ગદર્શિકા', ur: 'ڈسٹرکٹ اٹارنی انتخابی رہنما',
  ar: 'دليل انتخابات المدعي العام للمقاطعة', fa: 'راهنمای انتخابات دادستان ناحیه', 'pt-br': 'Guia das eleições para Promotor Distrital',
};
const NEW_NAME = 'Asian American DA Vote Guide';

// --- A. name and address -----------------------------------------------------------

test('every language has a new site name, recorded in the glossary', () => {
  assert.equal(ui('en')['site.name'], NEW_NAME);
  const glossary = JSON.parse(readFileSync(join(ROOT, 'i18n', 'glossary.json'), 'utf8'));
  const entry = glossary[NEW_NAME];
  assert.ok(entry && entry.note, 'glossary entry with a note');
  for (const l of languages) {
    if (l.code === 'en' || !existsSync(join(ROOT, 'i18n', l.code, 'ui.json'))) continue;
    const name = ui(l.code)['site.name'];
    assert.ok(name, `${l.code}: site.name`);
    if (OLD_NAMES[l.code]) assert.notEqual(name, OLD_NAMES[l.code], `${l.code}: site.name still has the old value`);
    assert.equal(entry[l.code], name, `${l.code}: glossary value equals site.name`);
  }
});

test('build output (HTML, .ics, 404) no longer contains the old site names', () => {
  const { out } = fixtureBuild();
  const files = walk(out, (p) => /\.(html|ics|xml|txt)$/.test(p));
  assert.ok(files.some((f) => f.endsWith('404.html')) && files.some((f) => f.endsWith('.ics')));
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    for (const [code, old] of Object.entries(OLD_NAMES)) assert.ok(!s.includes(old), `${rel(out, f)} contains the old ${code} name`);
  }
  assert.ok(read(out, 'en/index.html').includes(`<a class="brand" href="../en/">${NEW_NAME}</a>`));
  assert.ok(read(out, '404.html').includes(NEW_NAME));
  assert.ok(read(out, 'en/index.html').includes('District Attorney (DA)'), 'home intro spells out DA');
});

test('config defaults point at aadavote.github.io; SITE_BASE_URL still overrides them', () => {
  const site = JSON.parse(readFileSync(join(ROOT, 'config', 'site.json'), 'utf8'));
  assert.equal(site.base_url, 'https://aadavote.github.io/');
  assert.equal(site.repo_url, 'https://github.com/aadavote/aadavote.github.io');
  assert.equal(site.uid_suffix, 'da-voter-guide', 'calendar UIDs must not change');
  const def = fixtureBuild({}, { langs: ['en'], siteOverrides: {} });
  assert.ok(read(def.out, 'sitemap.xml').includes('<loc>https://aadavote.github.io/en/</loc>'));
  assert.ok(read(def.out, 'en/index.html').includes('href="https://github.com/aadavote/aadavote.github.io/issues/new?template=data-error.yml'));
  const env = fixtureBuild({ SITE_BASE_URL: 'https://mirror.example.org/guide' }, { langs: ['en'], siteOverrides: {} });
  const sm = read(env.out, 'sitemap.xml');
  assert.ok(sm.includes('<loc>https://mirror.example.org/guide/en/</loc>') && !sm.includes('aadavote.github.io/en/'));
  assert.ok(read(env.out, 'en/index.html').includes('hreflang="en" href="https://mirror.example.org/guide/en/"'));
});

// --- B. About page ---------------------------------------------------------------------

test('About: new section and a language list generated from config/languages.json', () => {
  const { out } = fixtureBuild();
  const about = read(out, 'en/about/index.html');
  assert.ok(about.includes('<h2>Who the guide is for</h2>'));
  assert.ok(about.includes('Asian American eligible voters'));
  const others = languages.filter((l) => l.code !== 'en');
  assert.match(about, new RegExp(`translated into (<bdi>)?${others.length}(</bdi>)? other languages`));
  for (const l of others) assert.ok(about.includes(`<span lang="${l.bcp47}" dir="${l.dir}">${l.endonym}</span>`), l.code);
  assert.ok(!about.includes('{{'), 'no unfilled placeholder');
  for (const l of others) {
    const page = read(out, `${l.code}/about/index.html`);
    assert.ok(page.includes(`<span lang="${languages[1].bcp47}" dir="${languages[1].dir}">${languages[1].endonym}</span>`), `${l.code}: list rendered`);
    if (existsSync(join(ROOT, 'i18n', l.code, 'pages', 'about.md'))) assert.ok(page.includes(NEW_NAME), `${l.code}: English name given in brackets`);
  }
});

test('i18n-check knows the page placeholders and rejects unknown ones', () => {
  assert.deepEqual(checkEnglish(ROOT).errors, []);
  const root = tmp('da-guide-i18n-');
  cpSync(join(ROOT, 'i18n', 'en'), join(root, 'i18n', 'en'), { recursive: true });
  const p = join(root, 'i18n', 'en', 'pages', 'about.md');
  writeFileSync(p, readFileSync(p, 'utf8') + '\n{{language_count}}\n');
  assert.ok(checkEnglish(root).errors.some((e) => e.includes('unknown placeholder {{language_count}}')));
});

// --- C. dates, intl and languages ------------------------------------------------

const ILO = {
  code: 'ilo', bcp47: 'ilo', endonym: 'Ilokano', dir: 'ltr',
  intl: {
    format_locale: 'en-US',
    months: ['Mon01', 'Mon02', 'Mon03', 'Mon04', 'Mon05', 'Mon06', 'Mon07', 'Mon08', 'Mon09', 'Mon10', 'Mon11', 'Mon12'],
    weekdays_short: ['Wd0', 'Wd1', 'Wd2', 'Wd3', 'Wd4', 'Wd5', 'Wd6'],
    date_pattern: '{day} {month} {year}',
    date_weekday_pattern: '{weekday}, {day} {month} {year}',
  },
};

test('every language uses the Gregorian calendar: fa and th show 2027', () => {
  const fa = makeFormatter({ code: 'fa', bcp47: 'fa' });
  assert.ok(fa.date('2027-11-02').includes('۲۰۲۷'), fa.date('2027-11-02'));
  assert.ok(!fa.date('2027-11-02').includes('۱۴۰۶'), 'no Persian calendar year');
  assert.ok(fa.dateWeekday('2027-11-02').includes('۲۰۲۷'));
  const th = makeFormatter({ code: 'th', bcp47: 'th' });
  assert.ok(th.date('2027-11-02').includes('2027') && !th.date('2027-11-02').includes('2570'), th.date('2027-11-02'));
  assert.ok(th.dateWeekday('2027-11-02').includes('2027'));
  for (const l of languages) {
    const f = makeFormatter(l);
    const latin = f.date('2027-11-02').replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
    assert.ok(latin.includes('2027'), `${l.code}: ${f.date('2027-11-02')}`);
  }
});

test('intl field: dates assembled from the given names; numbers and plurals use format_locale', () => {
  assert.deepEqual(intlProblems(ILO), []);
  const f = makeFormatter(ILO);
  assert.equal(f.locale, 'en-US');
  assert.equal(f.date('2027-11-02'), '2 Mon11 2027');
  assert.equal(f.dateWeekday('2027-11-02'), 'Wd2, 2 Mon11 2027');
  assert.equal(f.int(12345), '12,345');
  // Without intl, a locale Node has no data for falls back to en-US, not to the machine default.
  assert.equal(formatLocale({ code: 'hmn', bcp47: 'hmn' }), 'en-US');
  assert.ok(intlProblems({ code: 'x', bcp47: 'x', intl: { months: ['a'] } }).length >= 2);
  assert.ok(intlProblems({ code: 'x', bcp47: 'x', intl: { format_locale: 'en-US', date_pattern: '{month}' } }).some((p) => p.includes('all of')));
});

test('formatting with intl does not depend on the process default locale', () => {
  const script = `
    const { makeFormatter } = await import(${JSON.stringify(pathToFileURL(join(ROOT, 'build', 'lib', 'format.mjs')).href)});
    const ilo = ${JSON.stringify(ILO)};
    const out = [];
    for (const l of [ilo, { code: 'hmn', bcp47: 'hmn' }, { code: 'fa', bcp47: 'fa' }, { code: 'th', bcp47: 'th' }]) {
      const f = makeFormatter(l);
      out.push([f.date('2027-11-02'), f.dateWeekday('2027-11-02'), f.int(1234567), f.pct(0.1234), f.time('19:30')]);
    }
    console.log(JSON.stringify(out));`;
  const run = (locale) => {
    const env = { ...process.env, LANG: `${locale}.UTF-8`, LC_ALL: `${locale}.UTF-8`, LANGUAGE: locale };
    const p = spawnSync(process.execPath, ['--input-type=module', '-e', script], { env, encoding: 'utf8' });
    assert.equal(p.status, 0, p.stderr);
    return p.stdout.trim();
  };
  const a = run('de_DE');
  assert.equal(run('ja_JP'), a);
  assert.equal(run('en_US'), a);
  const [ilo, hmn] = JSON.parse(a);
  assert.equal(ilo[0], '2 Mon11 2027');
  assert.equal(hmn[0], 'November 2, 2027');
});

test('a language with intl builds with its own date names and a fixed plural rule', () => {
  const out = tmp('da-guide-test-');
  const langs = [...languages.filter((l) => l.code === 'en' || l.code === 'fa'), ILO];
  build({ out, data: FIXTURES, languages: langs, siteOverrides: NO_SITE_URLS }, { SOURCE_DATE_EPOCH: EPOCH });
  const home = read(out, 'ilo/index.html');
  assert.match(home, /<html lang="ilo" dir="ltr">/);
  assert.ok(home.includes('8 Mon06 2027'), 'upcoming election date uses the intl month names');
  assert.ok(read(out, 'fa/index.html').includes('۲۰۲۷'));
  const bad = { ...ILO, intl: { ...ILO.intl, months: ['only one'] } };
  assert.throws(() => build({ out: tmp('da-guide-test-'), data: FIXTURES, languages: [languages[0], bad], siteOverrides: NO_SITE_URLS }, { SOURCE_DATE_EPOCH: EPOCH }), /intl\.months/);
  const r = checkLanguage('ilo', { root: ROOT, lang: bad });
  assert.ok(r.errors.some((e) => e.includes('intl.months')));
});

test('root redirect: Hmong tags map to hmn; new languages match on the primary subtag', () => {
  const sup = ['en', 'es', 'zh-hans', 'zh-hant', 'fil', 'ilo', 'hmn', 'km', 'th', 'te', 'ta'];
  for (const t of ['hmn', 'mww', 'hnj', 'hmn-US', 'mww-Latn', 'hnj-US']) assert.equal(mapLang(t, sup), 'hmn', t);
  assert.equal(mapLang('ilo-PH', sup), 'ilo');
  assert.equal(mapLang('km-KH', sup), 'km');
  assert.equal(mapLang('th-TH', sup), 'th');
  assert.equal(mapLang('te-IN', sup), 'te');
  assert.equal(mapLang('ta-LK', sup), 'ta');
  assert.equal(mapLang('mww', ['en']), null, 'no Hmong site yet: fall through');
});

test('official-language aliases: fil matches tl, hmn matches mww and hnj, Chinese matches zh', () => {
  assert.ok(officialLanguageMatches('fil', ['es', 'tl']));
  assert.ok(officialLanguageMatches('fil', ['fil']));
  assert.ok(officialLanguageMatches('hmn', ['mww']));
  assert.ok(officialLanguageMatches('hmn', ['hnj']));
  assert.ok(officialLanguageMatches('hmn', ['hmn']));
  assert.ok(officialLanguageMatches('zh-hans', ['zh']) && officialLanguageMatches('zh-hant', ['zh']));
  assert.ok(officialLanguageMatches('pt-br', ['pt']));
  assert.ok(officialLanguageMatches('km', ['km']) && officialLanguageMatches('th', ['th']));
  assert.ok(!officialLanguageMatches('fil', ['es', 'zh']));
  assert.ok(!officialLanguageMatches('ko', ['ja']));
});

test('language switcher: scrollable, bounded to the viewport, closes on Escape or an outside click', () => {
  const css = readFileSync(join(ROOT, 'src', 'assets', 'site.css'), 'utf8');
  const rule = /\.lang-switch ul \{([^}]*)\}/.exec(css)[1];
  assert.match(rule, /overflow-y: auto/);
  assert.match(rule, /max-block-size: 70dvh/);
  assert.match(rule, /max-inline-size: calc\(100vw - 2rem\)/);
  const inside = { id: 'in' };
  const details = { open: true, contains: (n) => n === inside };
  assert.equal(shouldCloseSwitcher({ type: 'keydown', key: 'Escape' }, details), true);
  assert.equal(shouldCloseSwitcher({ type: 'keydown', key: 'Tab' }, details), false);
  assert.equal(shouldCloseSwitcher({ type: 'click', target: { id: 'out' } }, details), true);
  assert.equal(shouldCloseSwitcher({ type: 'click', target: inside }, details), false);
  assert.equal(shouldCloseSwitcher({ type: 'keydown', key: 'Escape' }, { ...details, open: false }), false);
});

test('CSS: system font stacks and line heights for km, th, te, ta; wrapping without break-all; nothing external', () => {
  const css = readFileSync(join(ROOT, 'src', 'assets', 'site.css'), 'utf8');
  for (const l of ['km', 'th', 'te', 'ta']) {
    assert.match(css, new RegExp(`:lang\\(${l}\\) \\{ --font: [^}]*sans-serif; \\}`), `${l} font stack`);
    assert.match(css, new RegExp(`:lang\\(${l}\\) body[^{]*\\{ line-height: 1\\.\\d+; \\}`), `${l} line height`);
  }
  assert.ok(!/break-all/.test(css));
  for (const sel of [/th, td \{[^}]*overflow-wrap: anywhere/, /\.card \{[^}]*overflow-wrap: anywhere/, /\.site-header \{[^}]*overflow-wrap: anywhere/]) assert.match(css, sel);
  assert.ok(!/@font-face|@import|url\(/i.test(css));
});

// --- D. coverage levels ---------------------------------------------------------------

// The fixture's pending jurisdiction becomes a basic one with an unknown cycle.
function basicFixtureBuild(langs) {
  const data = tmp('da-guide-data-');
  const out = tmp('da-guide-test-');
  cpSync(FIXTURES, data, { recursive: true });
  const jp = join(data, 'jurisdictions.json');
  const jur = JSON.parse(readFileSync(jp, 'utf8'));
  const fox = jur.jurisdictions.find((j) => j.id === 'xx-foxtrot');
  fox.priority = { ...fox.priority, phase1: false, research_pkg: null };
  writeFileSync(jp, JSON.stringify(jur, null, 2));
  const fromDelta = (sub) => JSON.parse(readFileSync(join(FIXTURES, sub, 'xx-delta.json'), 'utf8').replaceAll('xx-delta', 'xx-foxtrot'));
  const el = fromDelta('elections');
  el.coverage = 'basic';
  el.next_election = { cycle: { v: null, src: [], status: 'unverified' }, contests: [], key_dates: [] };
  writeFileSync(join(data, 'elections', 'xx-foxtrot.json'), JSON.stringify(el, null, 2));
  const vo = fromDelta('voting');
  vo.official_languages = { v: ['es', 'tl'], src: vo.official_languages.src, status: 'verified' };
  writeFileSync(join(data, 'voting', 'xx-foxtrot.json'), JSON.stringify(vo, null, 2));
  mkdirSync(join(data, 'candidates'), { recursive: true });
  writeFileSync(join(data, 'candidates', 'xx-foxtrot.json'), JSON.stringify({
    schema_version: 1, jurisdiction_id: 'xx-foxtrot', cycle: null,
    list_status: { v: 'none_yet', src: [], status: 'unverified' }, candidates: [], sources: [], last_reviewed: '2026-12-13',
  }, null, 2));
  return { data, ...build({ out, data, langs, siteOverrides: NO_SITE_URLS }, { SOURCE_DATE_EPOCH: EPOCH }) };
}

test('basic coverage: places status, page note, "not yet researched" sections and a null cycle', () => {
  const { out } = basicFixtureBuild(['en', 'fil', 'zh-hans']);
  const places = read(out, 'en/places/index.html');
  const row = places.slice(places.indexOf('data-name="foxtrot county'));
  assert.ok(places.includes('data-status="basic"') && places.includes('data-status="full"'));
  assert.ok(!places.includes('data-status="available"'));
  assert.ok(/<option value="full">Full guide<\/option><option value="basic">Basic information<\/option><option value="pending">Pending<\/option>/.test(places));
  assert.ok(places.includes('Basic information'));
  assert.ok(row.slice(0, row.indexOf('</tr>')).includes('not yet verified'), 'null cycle in the places table');
  const page = read(out, 'en/j/xx-foxtrot/index.html');
  assert.ok(page.includes('class="pending-banner basic-banner"'));
  assert.ok(page.includes(ui('en')['jur.basic_note']));
  for (const id of ['candidates', 'index']) {
    const sec = sectionOf(page, id);
    assert.ok(sec.includes(ui('en')['cand.not_researched']), id);
    assert.ok(!sec.includes(ui('en')['cand.none']), `${id}: no "no candidates known yet"`);
    assert.ok(!sec.includes('Data pending'), id);
  }
  assert.ok(sectionOf(page, 'votes').includes('<table'), 'the votes-needed section still renders from history');
  assert.ok(sectionOf(page, 'dates').includes('not yet verified'));
  assert.ok(existsSync(join(out, 'cal', 'en', 'xx-foxtrot.ics')));
  // Full-coverage pages are unchanged.
  assert.ok(!read(out, 'en/j/xx-alpha/index.html').includes('basic-banner'));
  assert.ok(sectionOf(read(out, 'en/j/xx-charlie/index.html'), 'candidates').includes(ui('en')['cand.none']));
  // fil readers see the official Tagalog materials note (data code tl).
  assert.ok(sectionOf(read(out, 'fil/j/xx-foxtrot/index.html'), 'how_to_vote').includes('class="highlight"'));
  assert.ok(!sectionOf(read(out, 'fil/j/xx-alpha/index.html'), 'how_to_vote').includes('class="highlight"'));
  assert.ok(sectionOf(read(out, 'zh-hans/j/xx-alpha/index.html'), 'how_to_vote').includes('class="highlight"'));
});

test('a candidates file with a null cycle renders without crashing', () => {
  // A basic page that does list a candidate: the cycle line says "not yet verified".
  const { data } = basicFixtureBuild(['en']);
  const cp = join(data, 'candidates', 'xx-foxtrot.json');
  const ca = JSON.parse(readFileSync(cp, 'utf8'));
  const unv = { v: null, src: [], status: 'unverified' };
  ca.candidates = [{ id: 'xx-foxtrot-2027-sample-casey', name: 'Casey Sample', ballot_order: null, party: unv, incumbent: true, status: unv, contest_ids: [], campaign_url: unv, official_url: unv }];
  writeFileSync(cp, JSON.stringify(ca, null, 2));
  const out = tmp('da-guide-test-');
  build({ out, data, langs: ['en'], siteOverrides: NO_SITE_URLS }, { SOURCE_DATE_EPOCH: EPOCH });
  const page = read(out, 'en/j/xx-foxtrot/index.html');
  assert.ok(sectionOf(page, 'candidates').includes('Election cycle: not yet verified.'));
  assert.ok(sectionOf(page, 'candidates').includes('Casey Sample'));
  assert.ok(sectionOf(page, 'index').includes('Casey Sample'));
});

test('methodology explains the coverage levels', () => {
  const { out } = fixtureBuild();
  const m = read(out, 'en/methodology/index.html');
  assert.ok(m.includes('<h3>Full guide and basic information</h3>'));
  assert.ok(m.includes('<strong>Basic information</strong>'));
});
