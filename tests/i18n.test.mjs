import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadI18n, forLang, hashUi, hashPage, hashRubric, sha8 } from '../build/lib/i18n.mjs';
import { checkLanguage, checkEnglish, writeState } from '../build/tools/i18n-check.mjs';
import { fixtureBuild, read, ROOT, FIXTURES } from './helpers.mjs';

const en = JSON.parse(readFileSync(join(ROOT, 'i18n', 'en', 'ui.json'), 'utf8'));

// Temporary roots are removed when the test process exits.
const tempRoots = [];
process.on('exit', () => {
  for (const d of tempRoots) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ignore */ } }
});

// A throwaway project root with English sources and a partial "es" translation.
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), 'da-guide-i18n-'));
  tempRoots.push(root);
  mkdirSync(join(root, 'config'), { recursive: true });
  cpSync(join(ROOT, 'config', 'languages.json'), join(root, 'config', 'languages.json'));
  cpSync(join(ROOT, 'i18n', 'en'), join(root, 'i18n', 'en'), { recursive: true });
  mkdirSync(join(root, 'i18n', 'es', 'pages'), { recursive: true });
  writeFileSync(join(root, 'i18n', 'es', 'ui.json'), JSON.stringify({
    'nav.home': 'Inicio',
    'nav.places': 'Todos los lugares',
    'footer.built': 'Página generada el {date}.',
    'home.places_link.one': 'Tabla de {n} lugar',
    'home.places_link.other': 'Tabla de los {n} lugares',
  }));
  writeFileSync(join(root, 'i18n', 'es', 'state.json'), JSON.stringify({
    ui: {
      'nav.home': hashUi(en['nav.home']),
      'nav.places': 'deadbeef', // English changed since translation: stale
      'footer.built': hashUi(en['footer.built']),
    },
    pages: { about: 'deadbeef' },
    rubric: null,
  }));
  writeFileSync(join(root, 'i18n', 'es', 'pages', 'about.md'), '# Acerca de\n\n{{report_links}}\n');
  return root;
}

const langs = (root) => JSON.parse(readFileSync(join(root, 'config', 'languages.json'), 'utf8')).languages;

test('hash definitions match plan section 16', () => {
  assert.equal(sha8('abc'), 'a9993e36');
  assert.equal(hashUi('Home'), sha8(Buffer.from('Home', 'utf8')));
  assert.equal(hashPage('a\r\nb\n'), sha8('a\nb\n'), 'pages hashed with LF line endings');
  assert.equal(hashRubric('{\r\n}'), sha8('{\n}'));
});

test('translations are used; missing and stale keys fall back to English in a lang span', () => {
  const root = tempRoot();
  const I = loadI18n({ root, dataDir: FIXTURES, languages: langs(root) });
  const L = forLang(I, langs(root).find((l) => l.code === 'es'));
  assert.equal(String(L.t('nav.home')), 'Inicio');
  assert.equal(String(L.t('nav.places')), '<span lang="en" dir="ltr">All places</span>', 'stale');
  assert.equal(String(L.t('nav.about')), '<span lang="en" dir="ltr">About</span>', 'missing');
  assert.equal(L.text('nav.about'), 'About');
  assert.equal(String(L.t('footer.built', { date: '1 <b>' })), 'Página generada el 1 &lt;b&gt;.', 'params are escaped');
  assert.equal(String(L.tp('home.places_link', 1, { n: '1' })), 'Tabla de 1 lugar');
  assert.equal(String(L.tp('home.places_link', 7, { n: '7' })), 'Tabla de los 7 lugares');
  assert.equal(L.page('about').fallback, true, 'stale page falls back');
  assert.equal(L.page('privacy').fallback, true, 'missing page falls back');
  const rep = I.report.languages.es;
  assert.ok(rep.stale_keys.includes('nav.places'));
  assert.ok(rep.missing_keys.includes('nav.about'));
  assert.ok(!rep.missing_keys.includes('nav.home'));
  assert.ok(rep.stale_pages.includes('about'));
  assert.ok(rep.missing_pages.includes('privacy'));
  assert.equal(rep.rubric, 'missing');
  assert.ok(rep.unchecked_keys.includes('home.places_link.one'), 'keys without a state hash are reported as unchecked');
  const Len = forLang(I, langs(root)[0]);
  assert.equal(String(Len.t('nav.about')), 'About', 'English is never wrapped');
});

test('i18n-check: placeholders, Markdown subset, write-state', () => {
  const root = tempRoot();
  writeFileSync(join(root, 'i18n', 'es', 'ui.json'), JSON.stringify({ 'footer.built': 'Generada {fecha}.', 'nav.home': 'Inicio <b>' }));
  writeFileSync(join(root, 'i18n', 'es', 'pages', 'privacy.md'), '# Privacidad\n\n<script>x</script>\n');
  const r = checkLanguage('es', { root, dataDir: FIXTURES });
  assert.ok(r.errors.some((e) => e.includes('footer.built') && e.includes('placeholders')));
  assert.ok(r.errors.some((e) => e.includes('nav.home') && e.includes('HTML')));
  assert.ok(r.errors.some((e) => e.includes('privacy.md') && e.includes('raw HTML')));
  assert.ok(r.errors.some((e) => e.includes('privacy.md') && e.includes('placeholders')));
  writeFileSync(join(root, 'i18n', 'es', 'ui.json'), JSON.stringify({ 'nav.home': 'Inicio', 'nav.places': 'Lugares' }));
  const st = writeState('es', { root, dataDir: FIXTURES });
  assert.deepEqual(st.ui, { 'nav.home': hashUi(en['nav.home']), 'nav.places': hashUi(en['nav.places']) });
  assert.equal(st.pages.about, hashPage(readFileSync(join(root, 'i18n', 'en', 'pages', 'about.md'), 'utf8')));
  const after = checkLanguage('es', { root, dataDir: FIXTURES });
  assert.equal(after.stale.length, 0);
});

test('English source passes i18n-check --strict', () => {
  const r = checkEnglish(ROOT);
  assert.deepEqual(r.errors, []);
  const p = spawnSync(process.execPath, [join(ROOT, 'build', 'tools', 'i18n-check.mjs'), '--lang', 'en', '--strict'], { encoding: 'utf8' });
  assert.equal(p.status, 0, p.stderr);
});

test('build writes i18n-report.json and uses no undefined English keys', () => {
  const { out, report } = fixtureBuild();
  const file = JSON.parse(read(out, 'i18n-report.json'));
  assert.deepEqual(file.en_missing_keys, []);
  assert.deepEqual(Object.keys(file.languages), JSON.parse(readFileSync(join(ROOT, 'config', 'languages.json'), 'utf8')).languages.map((l) => l.code));
  assert.deepEqual(file.languages.en.missing_keys, []);
  for (const [code, r] of Object.entries(file.languages)) {
    if (code === 'en') continue;
    const dir = join(ROOT, 'i18n', code);
    if (!existsSync(join(dir, 'ui.json'))) {
      assert.equal(r.missing_keys.length, Object.keys(en).length, `${code}: every key reported missing`);
      assert.equal(r.missing_pages.length, 4);
    }
    assert.ok(Array.isArray(r.stale_keys) && Array.isArray(r.unchecked_keys));
  }
  assert.deepEqual(file, JSON.parse(JSON.stringify(report)));
});

test('pages in a language without translations fall back to English inside lang spans', () => {
  const { out } = fixtureBuild();
  if (existsSync(join(ROOT, 'i18n', 'vi', 'ui.json'))) return; // translations exist; covered by the temp-root test
  const s = read(out, 'vi/index.html');
  assert.ok(s.includes('<span lang="en" dir="ltr">Home</span>'));
});
