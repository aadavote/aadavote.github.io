import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixtureBuild, read, walk, rel, decodeEntities, ROOT, FIXTURES } from './helpers.mjs';

const languages = JSON.parse(readFileSync(join(ROOT, 'config', 'languages.json'), 'utf8')).languages;
const jids = JSON.parse(readFileSync(join(FIXTURES, 'jurisdictions.json'), 'utf8')).jurisdictions.map((j) => j.id);
const STATIC = ['', 'places/', 'methodology/', 'privacy/', 'about/', 'not-covered/'];
const htmlFiles = (out) => walk(out, (p) => p.endsWith('.html'));
const main = (s) => s.slice(s.indexOf('<main'), s.indexOf('</main>'));

test('fixture build produces every page and feed for every configured language', () => {
  const { out, pages } = fixtureBuild();
  assert.ok(languages.length >= 16, 'at least the 16 first-round languages');
  for (const c of ['en', 'es', 'zh-hans', 'zh-hant', 'ko', 'ja', 'vi', 'fil', 'hi', 'bn', 'pa', 'gu', 'ur', 'ar', 'fa', 'pt-br']) {
    assert.ok(languages.some((l) => l.code === c), c);
  }
  for (const l of languages) {
    for (const p of STATIC) assert.ok(existsSync(join(out, l.code, p, 'index.html')), `${l.code}/${p}`);
    for (const id of jids) {
      assert.ok(existsSync(join(out, l.code, 'j', id, 'index.html')), `${l.code}/j/${id}`);
      assert.ok(existsSync(join(out, 'cal', l.code, `${id}.ics`)), `cal/${l.code}/${id}.ics`);
    }
  }
  assert.equal(pages.length, languages.length * (STATIC.length + jids.length) + 2);
  for (const f of ['index.html', '404.html', 'robots.txt', '.nojekyll', 'i18n-report.json', 'assets/site.css', 'assets/site.js', 'assets/analytics.js', 'assets/lang-redirect.js']) {
    assert.ok(existsSync(join(out, f)), f);
  }
  assert.ok(!existsSync(join(out, 'sitemap.xml')), 'no sitemap without SITE_BASE_URL');
});

test('every page has the right lang and dir; ar, fa and ur are RTL', () => {
  const { out } = fixtureBuild();
  for (const l of languages) {
    for (const p of [...STATIC, ...jids.map((id) => `j/${id}/`)]) {
      const s = read(out, `${l.code}/${p}index.html`);
      const m = /<html lang="([^"]+)" dir="(ltr|rtl)">/.exec(s);
      assert.ok(m, `${l.code}/${p}`);
      assert.equal(m[1], l.bcp47);
      assert.equal(m[2], l.dir);
    }
  }
  for (const code of ['ar', 'fa', 'ur']) assert.match(read(out, `${code}/index.html`), /<html lang="[^"]+" dir="rtl">/);
  assert.ok(read(out, 'ar/j/xx-alpha/index.html').includes('<bdi>'), 'Latin names and numbers are isolated on RTL pages');
});

test('CSP and no-referrer on every HTML page; no inline script or style; only same-origin resources', () => {
  const { out } = fixtureBuild();
  for (const f of htmlFiles(out)) {
    const s = read(out, rel(out, f));
    const name = rel(out, f);
    const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(s);
    assert.ok(csp, `${name}: CSP meta`);
    const policy = decodeEntities(csp[1]);
    for (const d of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data:", "connect-src 'self'", "base-uri 'none'", "form-action 'none'"]) {
      assert.ok(policy.includes(d), `${name}: ${d}`);
    }
    assert.ok(s.includes('<meta name="referrer" content="no-referrer">'), `${name}: referrer`);
    assert.ok(!/\sstyle\s*=/i.test(s), `${name}: style attribute`);
    assert.ok(!/<style[\s>]/i.test(s), `${name}: style element`);
    assert.ok(!/\son[a-z]+\s*=/i.test(s), `${name}: inline event handler`);
    for (const m of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      assert.match(m[1], /\ssrc="/, `${name}: script without src`);
      assert.equal(m[2].trim(), '', `${name}: inline script body`);
    }
    // Resources: script src, link href (stylesheet, icon, preload), img/source/video/audio/iframe src, CSS url().
    const refs = [
      ...[...s.matchAll(/<(?:script|img|source|video|audio|iframe|embed|track)\b[^>]*\ssrc="([^"]*)"/gi)].map((m) => m[1]),
      ...[...s.matchAll(/<link\b([^>]*)>/gi)].filter((m) => !/rel="alternate"/.test(m[1])).map((m) => (/href="([^"]*)"/.exec(m[1]) || [])[1]).filter(Boolean),
      ...[...s.matchAll(/<object\b[^>]*\sdata="([^"]*)"/gi)].map((m) => m[1]),
    ];
    for (const r of refs) assert.ok(!/^(?:[a-z]+:)?\/\//i.test(r), `${name}: external resource ${r}`);
  }
  const css = read(out, 'assets/site.css');
  assert.ok(!/@import|url\(\s*['"]?(?:https?:)?\/\//i.test(css), 'stylesheet loads nothing external');
  assert.ok(!/@font-face/i.test(css), 'no web fonts');
  for (const js of ['site.js', 'analytics.js', 'lang-redirect.js']) {
    const src = read(out, `assets/${js}`);
    assert.ok(!/\bimport\s[^;]*from\s+['"]https?:/.test(src) && !/import\(\s*['"]https?:/.test(src), `${js}: no remote imports`);
  }
});

test('default build contains no collector URL', () => {
  const { out } = fixtureBuild();
  for (const f of walk(out)) {
    const s = readFileSync(f, 'utf8');
    assert.ok(!/workers\.dev/.test(s), rel(out, f));
    if (!f.endsWith('.html')) continue;
    assert.ok(!s.includes('data-collector='), rel(out, f));
    assert.ok(decodeEntities(s).includes("connect-src 'self';"), `${rel(out, f)}: connect-src is self only`);
  }
});

test('collector configuration adds the collector origin to CSP and body data', () => {
  const { out } = fixtureBuild({ ANALYTICS_COLLECTOR_URL: 'https://stats.example.org/', ANALYTICS_CONSENT_MODE: 'opt-in' }, { langs: ['en'] });
  const s = read(out, 'en/index.html');
  assert.ok(decodeEntities(s).includes("connect-src 'self' https://stats.example.org;"));
  assert.ok(s.includes('data-collector="https://stats.example.org"'));
  assert.ok(s.includes('data-consent="opt-in"'));
  assert.ok(s.includes('id="consent"'), 'consent notice is rendered in opt-in mode');
  assert.ok(read(out, 'en/privacy/index.html').includes('Anonymous statistics are turned on'));
});

test('base URL enables hreflang and sitemap; GITHUB_REPOSITORY enables report links', () => {
  const { out, warnings } = fixtureBuild({ SITE_BASE_URL: 'https://guide.example.org/sub', GITHUB_REPOSITORY: 'example-org/example-repo' }, { langs: ['en', 'ar'] });
  const s = read(out, 'en/j/xx-alpha/index.html');
  assert.ok(s.includes('<link rel="alternate" hreflang="ar" href="https://guide.example.org/sub/ar/j/xx-alpha/">'));
  assert.ok(s.includes('hreflang="x-default"'));
  const sm = read(out, 'sitemap.xml');
  assert.ok(sm.includes('<loc>https://guide.example.org/sub/en/j/xx-alpha/</loc>'));
  assert.ok(read(out, 'robots.txt').includes('Sitemap: https://guide.example.org/sub/sitemap.xml'));
  assert.ok(s.includes('href="https://github.com/example-org/example-repo/issues/new?template=data-error.yml'));
  assert.ok(main(s).includes('class="card-report"'), 'candidate cards have a report link');
  assert.ok(!warnings.some((w) => w.includes('repo_url')));
  // 404 uses same-origin absolute URLs because it is served at any depth.
  assert.ok(read(out, '404.html').includes('href="https://guide.example.org/sub/assets/site.css"'));
});

test('without repo_url the report links are omitted with a build warning', () => {
  const { out, warnings } = fixtureBuild();
  assert.ok(warnings.some((w) => w.includes('repo_url is empty')));
  assert.ok(!read(out, 'en/index.html').includes('issues/new'));
});

test('footer: privacy link and machine-translation notice on every page', () => {
  const { out } = fixtureBuild();
  for (const l of languages) {
    for (const p of [...STATIC, `j/${jids[0]}/`]) {
      const s = read(out, `${l.code}/${p}index.html`);
      const footer = s.slice(s.indexOf('<footer'));
      assert.ok(footer.includes('privacy/"'), `${l.code}/${p}: privacy link`);
      assert.ok(footer.includes('class="mt-notice"'), `${l.code}/${p}: MT notice`);
    }
  }
});

test('score display: drafts show no number or bar; reviewed shows them; insufficient information', () => {
  const { out } = fixtureBuild();
  for (const l of languages) {
    const s = read(out, `${l.code}/j/xx-alpha/index.html`);
    const cards = [...s.matchAll(/<li class="card ix-card" data-score-state="(\w+)">([\s\S]*?)<\/li>(?=<li class="card ix-card"|<\/ul>)/g)];
    const draft = cards.find((c) => c[2].includes('Quinn Zeta'));
    assert.equal(draft[1], 'pending');
    assert.ok(!/ix-bar|ix-marker|ix-value|role="img"/.test(draft[2]), 'no bar for a draft');
    assert.ok(!/\d/.test(draft[2].replace(/<[^>]+>/g, '').replace('Quinn Zeta', '')), 'no number for a draft');
    assert.ok(!s.includes('must never be displayed'), 'draft summary hidden');
    assert.ok(!s.includes('4.4') && !s.includes('4,4'), 'draft composite value hidden');
    const reviewed = cards.find((c) => c[2].includes('Avery Example'));
    assert.equal(reviewed[1], 'reviewed');
    assert.ok(reviewed[2].includes('ix-marker ix-p13'));
    assert.ok(reviewed[2].includes('role="img" aria-label="'));
  }
  const en = read(out, 'en/j/xx-alpha/index.html');
  assert.ok(en.includes('Assessment pending review'));
  assert.ok(en.includes('Index: 2.3'));
  assert.ok(en.includes('The index describes positions. A higher or lower value is not better or worse.'));
  const bravo = read(out, 'en/j/xx-bravo/index.html');
  assert.ok(bravo.includes('data-score-state="insufficient"'));
  assert.ok(bravo.includes('Insufficient information'));
  assert.ok(!/ix-marker/.test(bravo));
});

test('candidate order: ballot order when complete, otherwise alphabetical by surname', () => {
  const { out } = fixtureBuild();
  const a = main(read(out, 'en/j/xx-alpha/index.html'));
  const names = [...a.matchAll(/<h3 class="card-name">([^<]+)<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(names.slice(0, 3), ['Avery Example', 'Rowan Moss', 'Quinn Zeta']);
  const b = main(read(out, 'en/j/xx-bravo/index.html'));
  const bn = [...b.matchAll(/<h3 class="card-name">([^<]+)<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(bn.slice(0, 2), ['Emery Madeup', 'Drew Fictional']);
  assert.ok(b.includes('listed in ballot order'));
});

test('jurisdiction sections, pending data, unverified and secondary marks', () => {
  const { out } = fixtureBuild();
  const ids = ['overview', 'dates', 'how_to_vote', 'calendar', 'votes', 'candidates', 'index', 'sources'];
  for (const id of jids) {
    const s = read(out, `en/j/${id}/index.html`);
    let last = -1;
    for (const sec of ids) {
      const at = s.indexOf(`<section id="${sec}"`);
      assert.ok(at > last, `${id}: section ${sec} in order`);
      last = at;
    }
  }
  const fox = read(out, 'en/j/xx-foxtrot/index.html');
  for (const sec of ['dates', 'votes', 'candidates', 'index']) {
    const part = fox.slice(fox.indexOf(`<section id="${sec}"`), fox.indexOf('</section>', fox.indexOf(`<section id="${sec}"`)));
    assert.ok(part.includes('Data pending'), `pending: ${sec}`);
  }
  assert.ok(fox.includes('https://sos.example.org/register'), 'state-level links on a pending page');
  assert.ok(fox.includes('data-ics="../../../cal/en/xx-foxtrot.ics"'));
  const delta = read(out, 'en/j/xx-delta/index.html');
  assert.ok(delta.includes('not yet verified'));
  assert.ok(delta.includes('Check with <a href="https://vote.example.org/xx-delta"'));
  assert.ok(delta.includes('was uncontested'));
  assert.ok(delta.includes('most recent contested election for this office, held in 2020'));
  const bravo = read(out, 'en/j/xx-bravo/index.html');
  assert.ok(bravo.includes('expected in 2028, not yet verified'));
  assert.ok(bravo.includes('closed party primary'));
  const echo = read(out, 'en/j/xx-echo/index.html');
  assert.ok(echo.includes('class="mark-secondary"'));
  assert.ok(echo.includes('final round of ranked-choice counting'));
  const charlie = read(out, 'en/j/xx-charlie/index.html');
  assert.ok(charlie.includes('Votes needed to force a runoff'));
  assert.ok(charlie.includes('No candidates are known yet.'));
  const golf = read(out, 'en/j/xx-golf/index.html');
  assert.ok(golf.includes('Hotel County') && golf.includes('Multi-county district'));
  assert.ok(golf.includes('No contested election for this office was found'));
  const alpha = read(out, 'en/j/xx-alpha/index.html');
  assert.ok(alpha.includes('decided by 2,000 votes'));
  assert.ok(alpha.includes('(range 3.3% to 3.4%)'));
  assert.ok(alpha.includes('Illustrative scenarios (assumptions, not estimates)'));
});

test('home lists verified upcoming elections; places page has filters that stay in the browser', () => {
  const { out } = fixtureBuild();
  const home = read(out, 'en/index.html');
  assert.ok(home.includes('June 8, 2027'));
  assert.ok(home.includes('November 2, 2027'));
  assert.ok(!home.includes('2028'), 'November 2028 is outside the 18-month window');
  const places = read(out, 'en/places/index.html');
  assert.ok(places.includes('id="place-filters" hidden'));
  assert.ok(!/<form\b/i.test(places), 'no form that could submit');
  assert.ok(!/<input[^>]*\sname=/i.test(places), 'filter inputs have no name');
  assert.ok(places.includes('data-band="le5"'));
  assert.ok(places.includes('data-status="pending"'));
});

test('privacy page renders the status line and the opt-out switch; long-form pages exist', () => {
  const { out } = fixtureBuild();
  const p = read(out, 'en/privacy/index.html');
  assert.ok(p.includes('Statistics are not turned on. This site currently collects no usage data.'));
  assert.ok(p.indexOf('Statistics are not turned on') < p.indexOf('<h2'), 'status line comes first');
  assert.ok(/<button type="button" id="stats-toggle"/.test(p));
  assert.ok(p.includes('24'), 'retention months');
  for (const k of ['lang_pref', 'stats_optout', 'stats_optin', 'stats_notice_seen', 'sid', 'seq']) assert.ok(p.includes(k), k);
  const m = read(out, 'en/methodology/index.html');
  assert.ok(m.includes('id="rubric"'));
  assert.ok(m.includes('Fixture anchor 1 for bail.'));
  const nc = read(out, 'en/not-covered/index.html');
  assert.ok(nc.includes('Juliet County'));
  assert.ok(nc.includes('appointed by the governor'));
  assert.ok(read(out, 'en/about/index.html').includes('<h1>About this guide</h1>'));
});

test('root redirect page and 404', () => {
  const { out } = fixtureBuild();
  const idx = read(out, 'index.html');
  assert.ok(idx.includes('<script type="module" src="assets/lang-redirect.js"></script>'));
  assert.ok(idx.includes('<noscript><meta http-equiv="refresh" content="0; url=en/"></noscript>'));
  assert.ok(idx.includes(`data-langs="${languages.map((l) => l.code).join(',')}"`));
  const nf = read(out, '404.html');
  assert.ok(nf.includes('Page not found'));
  for (const l of languages) assert.ok(nf.includes(`href="${l.code}/"`));
});

test('internal links are relative', () => {
  const { out } = fixtureBuild();
  for (const f of htmlFiles(out)) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/\shref="(\/[^"]*)"/g)) assert.fail(`${rel(out, f)}: root-relative link ${m[1]}`);
  }
});
