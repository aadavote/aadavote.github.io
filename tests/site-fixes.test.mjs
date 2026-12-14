// Build-level tests for the phase-1 review fixes (plan section 21): derived
// totals, candidate list status, appointed prosecutors on the not-covered
// page, the office label, the privacy table, the home-page note, source-list
// separators and builds without English.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../build/build.mjs';
import { fixtureBuild, read, FIXTURES, ROOT, EPOCH } from './helpers.mjs';

const made = [];
process.on('exit', () => { for (const d of made) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ignore */ } } });

// Copy the fixture data to the OS temp folder, change it, and build from the copy.
function mutatedBuild(mutate, langs) {
  const data = mkdtempSync(join(tmpdir(), 'da-guide-data-'));
  const out = mkdtempSync(join(tmpdir(), 'da-guide-test-'));
  made.push(data, out);
  cpSync(FIXTURES, data, { recursive: true });
  const edit = (rel, fn) => {
    const p = join(data, rel);
    const obj = JSON.parse(readFileSync(p, 'utf8'));
    fn(obj);
    writeFileSync(p, JSON.stringify(obj, null, 2));
  };
  mutate(edit);
  return build({ out, data, langs }, { SOURCE_DATE_EPOCH: EPOCH });
}

const ui = (code) => JSON.parse(readFileSync(join(ROOT, 'i18n', code, 'ui.json'), 'utf8'));
const sectionOf = (s, id) => {
  const at = s.indexOf(`<section id="${id}"`);
  return s.slice(at, s.indexOf('</section>', at));
};
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// --- derived total --------------------------------------------------------------

const noTotals = (edit) => edit('elections/xx-delta.json', (el) => {
  for (const h of el.history) for (const c of h.contests) c.total_votes = { v: null, src: [], status: 'unverified' };
});

test('derived total: the note appears under the votes table, translated in zh-hans and ar', () => {
  const { out } = mutatedBuild(noTotals, ['en', 'zh-hans', 'ar']);
  const en = sectionOf(read(out, 'en/j/xx-delta/index.html'), 'votes');
  const note = 'The official report prints no total for this contest. The total used here is the sum of the votes for the listed candidates.';
  assert.ok(en.includes(`</tbody></table></div>\n<p class="note total-derived">${note}</p>`), 'note directly under the votes table');
  // xx-delta's 2024 cycle is uncontested: its derived T gets the note too.
  assert.equal(en.split(note).length - 1, 2, 'one note for the uncontested contest, one for the reference contest');
  assert.ok(en.indexOf(note) > en.indexOf('was uncontested'));
  assert.ok(en.includes('decided by'), 'a margin is calculated');
  for (const code of ['zh-hans', 'ar']) {
    const s = sectionOf(read(out, `${code}/j/xx-delta/index.html`), 'votes');
    assert.ok(s.includes(esc(ui(code)['votes.note.total_derived'])), `${code}: translated note`);
    assert.ok(!s.includes(note), `${code}: no English note`);
    const block = s.slice(s.indexOf('class="note total-derived"'));
    assert.ok(!block.slice(0, block.indexOf('</p>')).includes('lang="en"'), `${code}: no English fallback`);
  }
});

test('derived total: no note when the official total is printed', () => {
  const { out } = fixtureBuild();
  for (const id of ['xx-alpha', 'xx-delta']) assert.ok(!read(out, `en/j/${id}/index.html`).includes('total-derived'), id);
});

// --- candidate list status --------------------------------------------------------

test('candidate list none_yet with no source shows the text without "not yet verified"', () => {
  const { out } = fixtureBuild();
  const en = sectionOf(read(out, 'en/j/xx-delta/index.html'), 'candidates');
  assert.ok(en.includes('no candidates known yet'));
  assert.ok(!en.includes('not yet verified'));
  assert.ok(!en.includes('class="cite"'), 'no citation when src is empty');
  for (const code of ['zh-hans', 'ar']) {
    const s = sectionOf(read(out, `${code}/j/xx-delta/index.html`), 'candidates');
    const u = ui(code);
    assert.ok(s.includes(esc(u['list_status.none_yet'])), code);
    assert.ok(!s.includes(esc(u['status.not_yet_verified'])), code);
    assert.ok(!s.includes('lang="en"'), `${code}: no English fallback`);
  }
  // A verified none_yet keeps its citation.
  const charlie = sectionOf(read(out, 'en/j/xx-charlie/index.html'), 'candidates');
  assert.ok(charlie.includes('no candidates known yet'));
  assert.ok(charlie.includes('class="cite"'));
});

test('candidate list status null keeps the "not yet verified" text', () => {
  const { out } = mutatedBuild((edit) => edit('candidates/xx-delta.json', (c) => { c.list_status = { v: null, src: [], status: 'unverified' }; }), ['en']);
  const s = sectionOf(read(out, 'en/j/xx-delta/index.html'), 'candidates');
  assert.ok(s.includes('not yet verified'));
  assert.ok(!s.includes('no candidates known yet'));
});

// --- not-covered page -------------------------------------------------------------

test('not-covered page lists appointed prosecutors with reason, share and source', () => {
  const { out } = fixtureBuild();
  const en = read(out, 'en/not-covered/index.html');
  assert.ok(en.includes('<h2 id="appointed">Local prosecutors who are appointed, not elected</h2>'));
  const block = en.slice(en.indexOf('id="appointed"'));
  assert.ok(block.includes('<h3>Lima County</h3>'));
  assert.ok(block.includes('Example State'));
  assert.ok(block.includes('13.7%'));
  assert.ok(block.includes('The prosecutor is appointed by the mayor with the approval of the county council, not elected by voters.'));
  assert.ok(block.includes('href="https://elections.example.org/lima/charter" data-link-kind="source" data-source-id="ex-lima-charter"'));
  for (const code of ['zh-hans', 'ar']) {
    const s = read(out, `${code}/not-covered/index.html`);
    const u = ui(code);
    const b = s.slice(s.indexOf('id="appointed"'));
    assert.ok(s.includes(esc(u['nc.appointed_heading'])), `${code}: heading`);
    assert.ok(b.includes(esc(u['reason.appointed_by_mayor'])), `${code}: reason`);
    assert.ok(!b.slice(0, b.indexOf('</div></div>')).includes('lang="en"'), `${code}: no English fallback`);
  }
});

test('not-covered page marks counties that qualify through a city or town', () => {
  const { out } = fixtureBuild();
  const en = read(out, 'en/not-covered/index.html');
  const row = (name) => { const at = en.indexOf(`<th scope="row">${name}`); return en.slice(at, en.indexOf('</tr>', at)); };
  assert.ok(row('Kilo County').includes('Qualifies through a city or town in the county'));
  assert.ok(!row('Juliet County').includes('Qualifies through'));
  const zh = read(out, 'zh-hans/not-covered/index.html');
  assert.ok(zh.includes(esc(ui('zh-hans')['nc.place_share_note'])));
});

test('not-covered page renders no appointed heading when the array is missing or empty', () => {
  const heading = 'Local prosecutors who are appointed, not elected';
  const removed = mutatedBuild((edit) => edit('excluded.json', (x) => { delete x.jurisdictions; }), ['en', 'zh-hans']);
  const empty = mutatedBuild((edit) => edit('excluded.json', (x) => { x.jurisdictions = []; }), ['en']);
  for (const { out } of [removed, empty]) {
    const s = read(out, 'en/not-covered/index.html');
    assert.ok(!s.includes(heading));
    assert.ok(!s.includes('id="appointed"'));
    assert.ok(s.includes('Juliet County'), 'state list still shown');
  }
  assert.ok(!read(removed.out, 'zh-hans/not-covered/index.html').includes('id="appointed"'));
});

// --- labels and pages ----------------------------------------------------------------

test('office row describes a partisan election with party nominees', () => {
  const { out } = fixtureBuild();
  const s = read(out, 'en/j/xx-alpha/index.html');
  assert.ok(s.includes('Partisan election (candidates may run as party nominees)'));
  assert.ok(!s.includes('Party labels on the ballot'));
});

test('privacy table row p names the cited source code and the language change fields', () => {
  for (const code of ['en']) {
    const md = readFileSync(join(ROOT, 'i18n', code, 'pages', 'privacy.md'), 'utf8');
    const row = md.split('\n').find((l) => /^\|\s*p\s*\|/.test(l));
    assert.ok(row.includes('el-s4'), 'source code example');
    assert.ok(row.includes('previous language') && row.includes('new language') && row.includes('how it was chosen'));
  }
  for (const code of JSON.parse(readFileSync(join(ROOT, 'config', 'languages.json'), 'utf8')).languages.map((l) => l.code)) {
    const md = readFileSync(join(ROOT, 'i18n', code, 'pages', 'privacy.md'), 'utf8');
    const row = md.split('\n').find((l) => /^\|\s*p\s*\|/.test(l));
    assert.ok(row && row.includes('el-s4'), `${code}: p row mentions the source code`);
  }
});

test('home page marks a conditional upcoming contest as held only if needed', () => {
  const { out } = mutatedBuild((edit) => edit('elections/xx-alpha.json', (el) => {
    el.next_election.contests.find((c) => c.contest_id === 'xx-alpha-2027-primary-dem').conditional = true;
  }), ['en', 'zh-hans']);
  const home = read(out, 'en/index.html');
  const row = (s, date) => { const at = s.indexOf(date); return s.slice(at, s.indexOf('</tr>', at)); };
  assert.ok(row(home, 'June 8, 2027').includes('Held only if needed.'));
  assert.ok(!row(home, 'November 2, 2027').includes('Held only if needed.'));
  assert.ok(read(out, 'zh-hans/index.html').includes(esc(ui('zh-hans')['dates.conditional'])));
  // Without the flag the note is absent.
  assert.ok(!read(fixtureBuild().out, 'en/index.html').includes('Held only if needed.'));
});

test('source list separates its parts with a middle dot in every language', () => {
  const { out } = fixtureBuild();
  for (const code of ['en', 'zh-hans', 'ar']) {
    const s = read(out, `${code}/j/xx-alpha/index.html`);
    const items = [...s.matchAll(/<li id="src-[^"]+">([\s\S]*?)<\/li>/g)].map((m) => m[1]);
    assert.ok(items.length > 0, code);
    for (const it of items) {
      const text = it.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      assert.ok(/ · .+ · /.test(text), `${code}: ${text}`);
      assert.ok(!it.includes('</a>, '),`${code}: no hard-coded comma after the title`);
      const tier = code === 'en' ? 'Official source' : ui(code)['tier.official'];
      assert.ok(!text.includes(`${tier}.`) && !text.includes(`${tier},`), `${code}: no hard-coded punctuation after the tier`);
    }
  }
});

test('a build whose --langs leaves out English does not crash', () => {
  const { out, pages } = fixtureBuild({}, { langs: ['zh-hans', 'ar'] });
  assert.ok(existsSync(join(out, 'zh-hans', 'index.html')));
  assert.ok(existsSync(join(out, 'ar', 'j', 'xx-alpha', 'index.html')));
  assert.ok(!existsSync(join(out, 'en')));
  assert.ok(existsSync(join(out, 'index.html')) && existsSync(join(out, '404.html')));
  assert.ok(!read(out, '404.html').includes('href="en/'), '404 links only to built languages');
  assert.ok(pages.length > 0);
});
