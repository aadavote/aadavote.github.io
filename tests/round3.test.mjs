// Round 3 (docs/plan-round3.md): city prosecutor pages (2.5), city calendar
// feeds (2.6), case-scope rules for the index (2.7) and winners who have not
// yet taken office (3.2). The fixture city is xx-harbor-point-city, whose
// parent county-level record is xx-alpha.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, parseArgs } from '../build/build.mjs';
import { makeFormatter } from '../build/lib/format.mjs';
import { mergeCityCounty } from '../build/lib/ics.mjs';
import { CASE_SCOPE, scopeNotApplicable, caseScopeOf, isCity } from '../src/templates/parts.mjs';
import { officeholderView } from '../src/templates/jurisdiction.mjs';
import { cleanProps } from '../src/assets/analytics.js';
import { validateEvent } from '../worker/src/index.js';
import { fixtureBuild, read, FIXTURES, ROOT, EPOCH, NO_SITE_URLS } from './helpers.mjs';

const CITY = 'xx-harbor-point-city';
const COUNTY = 'xx-alpha';
const languages = JSON.parse(readFileSync(join(ROOT, 'config', 'languages.json'), 'utf8')).languages;
const ui = (code) => JSON.parse(readFileSync(join(ROOT, 'i18n', code, 'ui.json'), 'utf8'));
const en = ui('en');
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const sectionOf = (s, id) => {
  const at = s.indexOf(`<section id="${id}"`);
  assert.ok(at >= 0, `section ${id} present`);
  return s.slice(at, s.indexOf('</section>', at));
};
const SECTIONS = ['overview', 'dates', 'how_to_vote', 'calendar', 'votes', 'candidates', 'index', 'sources'];

const made = [];
process.on('exit', () => {
  for (const d of made) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ignore */ } }
});

// Build a copy of the fixture data after `mutate` edits it.
function mutatedBuild(mutate, opts = {}) {
  const data = mkdtempSync(join(tmpdir(), 'da-guide-data-'));
  const out = mkdtempSync(join(tmpdir(), 'da-guide-test-'));
  made.push(data, out);
  cpSync(FIXTURES, data, { recursive: true });
  const edit = (rel, fn) => {
    const p = join(data, rel);
    const obj = JSON.parse(readFileSync(p, 'utf8'));
    const res = fn(obj);
    writeFileSync(p, JSON.stringify(res === undefined ? obj : res, null, 2));
  };
  const remove = (rel) => rmSync(join(data, rel), { force: true });
  const write = (rel, obj) => writeFileSync(join(data, rel), JSON.stringify(obj, null, 2));
  mutate({ edit, remove, write });
  return build({ out, data, siteOverrides: NO_SITE_URLS, ...opts }, { SOURCE_DATE_EPOCH: EPOCH });
}

// The fixture data with the city record and its files taken out.
const withoutCity = (opts) => mutatedBuild(({ edit, remove }) => {
  edit('jurisdictions.json', (d) => { d.jurisdictions = d.jurisdictions.filter((j) => j.id !== CITY); });
  for (const kind of ['elections', 'voting', 'candidates']) remove(`${kind}/${CITY}.json`);
}, opts);

const vevents = (ics) => ics.split('BEGIN:VEVENT\r\n').slice(1).map((b) => `BEGIN:VEVENT\r\n${b.slice(0, b.indexOf('END:VEVENT\r\n'))}END:VEVENT\r\n`);
const field = (ev, name) => {
  const m = ev.replace(/\r\n[ \t]/g, '').match(new RegExp(`^${name}[;:](.*)$`, 'm'));
  return m ? m[1] : null;
};

// ---- the city page ------------------------------------------------------------

test('city page: eight sections, case scope row, scope note and county summary', () => {
  const { out } = fixtureBuild();
  const page = read(out, `en/j/${CITY}/index.html`);
  for (const id of SECTIONS) assert.ok(page.includes(`<section id="${id}"`), `section ${id}`);
  assert.equal((page.match(/<section id="/g) || []).length, SECTIONS.length, 'no new sections');
  const ov = sectionOf(page, 'overview');
  assert.ok(ov.includes(`<th scope="row">${en['jur.overview.case_scope']}</th><td>${en['case_scope.misdemeanor_only']}</td>`));
  assert.ok(ov.includes(`<td>${en['office.city_attorney']}</td>`));
  assert.ok(ov.includes(`<td>${en['unit.city']}</td>`));
  assert.ok(ov.includes('The City Attorney prosecutes misdemeanors committed in Harbor Point. Felonies are prosecuted by the District Attorney of Alpha County.'));
  const block = ov.slice(ov.indexOf('<div class="county-race">'), ov.indexOf('</div>', ov.indexOf('<div class="county-race">')));
  assert.ok(block.includes(`<h3>${en['jur.city.county_heading']}</h3>`));
  assert.ok(block.includes('Voters in Harbor Point also vote for the District Attorney of Alpha County.'));
  assert.ok(block.includes('<td>Avery Example<sup'), 'county officeholder');
  assert.ok(block.includes('Next election for District Attorney</th><td>June 8, 2027<sup'), 'first upcoming verified county contest date');
  assert.ok(block.includes(`<td>${en['places.status.full']}</td>`), 'county coverage level');
  assert.ok(block.includes(`<a href="../../../en/j/${COUNTY}/">Dates, candidates and past results for Alpha County</a>`));
  // A city page has no table of places inside it.
  assert.ok(!ov.includes(`<h3>${en['jur.places.heading']}</h3>`));
  assert.ok(!ov.includes(esc(en['jur.places.none'])));
  // The census figures are the city's own.
  assert.ok(ov.includes('<td>150,000</td>'));
  assert.ok(sectionOf(page, 'votes').includes(`<p class="note">${esc(en['votes.city_note'])}</p>`));
  assert.ok(sectionOf(page, 'index').includes(esc(en['index.city_note'])));
  assert.ok(sectionOf(page, 'calendar').includes('<p>This feed also includes the dates for the District Attorney election in Alpha County.</p>'));
});

test('city page: office facts never fall back to data/states.json', () => {
  const { out } = fixtureBuild();
  const ov = sectionOf(read(out, `en/j/${CITY}/index.html`), 'overview');
  const rowOf = (label) => {
    const at = ov.indexOf(`<th scope="row">${esc(label)}</th>`);
    return at < 0 ? null : ov.slice(at, ov.indexOf('</tr>', at));
  };
  // The XX state table says partisan_primary_general and closed; the city file leaves both unverified.
  for (const key of ['jur.office.election_system', 'jur.office.primary_access']) {
    const r = rowOf(en[key]);
    assert.ok(r, key);
    assert.ok(r.includes(en['status.not_yet_verified']), `${key} not yet verified`);
    assert.ok(!r.includes('#src-st-'), `${key} cites no state source`);
  }
  assert.ok(!ov.includes(en['election_system.partisan_primary_general']));
  assert.ok(!ov.includes(en['primary_access.closed']));
  assert.equal(rowOf(en['jur.office.cycle_note']), null, 'no state cycle note');
  assert.ok(rowOf(en['jur.office.partisan']).includes('#src-el-'), 'partisan from the city file');
  assert.ok(!ov.includes('#src-st-'), 'the overview cites no state source');
  // A county page keeps its state fallback (xx-bravo's own file has no cycle note).
  const county = sectionOf(read(out, 'en/j/xx-bravo/index.html'), 'overview');
  assert.ok(county.includes(`<th scope="row">${esc(en['jur.office.cycle_note'])}</th>`));
  // The candidates section does not borrow the state's partisan value either.
  // (The state election office links under how_to_vote are voting help, not
  // office facts, and stay.)
  const page = read(out, `en/j/${CITY}/index.html`);
  assert.ok(!sectionOf(page, 'candidates').includes('#src-st-'));
});

test('county page: lists the cities whose parent_id points to it', () => {
  const { out } = fixtureBuild();
  const ov = sectionOf(read(out, `en/j/${COUNTY}/index.html`), 'overview');
  assert.ok(ov.includes(`<h3>${en['jur.county.cities_heading']}</h3>`));
  assert.ok(ov.includes('The District Attorney prosecutes felonies there.'));
  assert.ok(ov.includes(`<li><a href="../../../en/j/${CITY}/">City of Harbor Point</a> (City Attorney)</li>`));
  // Other county pages have no such block.
  assert.ok(!read(out, 'en/j/xx-bravo/index.html').includes('county-cities'));
});

test('places and home pages: the city row comes right after its county', () => {
  const { out } = fixtureBuild();
  const places = read(out, 'en/places/index.html');
  const rows = [...places.matchAll(/<tr data-state="[^"]*"[^>]*>\s*<th scope="row"><a href="[^"]*\/j\/([a-z0-9-]+)\/"/g)].map((m) => m[1]);
  assert.equal(rows[rows.indexOf(COUNTY) + 1], CITY);
  assert.equal(rows.filter((r) => r === CITY).length, 1);
  const cityRow = places.slice(places.indexOf(`/j/${CITY}/`) - 250, places.indexOf('</tr>', places.indexOf(`/j/${CITY}/`)));
  assert.ok(cityRow.includes('class="city-row"'));
  assert.ok(cityRow.includes('City in Alpha County'));
  assert.ok(cityRow.includes('<td>City Attorney</td>'));
  assert.match(cityRow, /data-name="[^"]*harbor point[^"]*alpha county/);
  const home = read(out, 'en/index.html');
  assert.ok(home.includes(esc(en['home.city_note'])));
  const items = [...home.matchAll(/<li[^>]*><a href="[^"]*\/j\/([a-z0-9-]+)\/">/g)].map((m) => m[1]);
  assert.equal(items[items.indexOf(COUNTY) + 1], CITY);
  assert.ok(home.includes(`<a href="../en/j/${CITY}/">City of Harbor Point</a><br><span class="note city-in">City in Alpha County</span>`));
  // Translated pages use the translated note.
  const ar = ui('ar');
  assert.ok(read(out, 'ar/places/index.html').includes(ar['places.city_in'].replace('{county}', '<bdi>Alpha County</bdi>')));
});

test('home page: no city note when the list has no city records', () => {
  const { out } = withoutCity({ langs: ['en'] });
  assert.ok(!read(out, 'en/index.html').includes(esc(en['home.city_note'])));
});

// ---- calendar feeds -------------------------------------------------------------

test('city feed: city dates plus the county dates, sorted, with cal.name_city', () => {
  const { out } = fixtureBuild();
  const city = read(out, `cal/en/${CITY}.ics`);
  const county = read(out, `cal/en/${COUNTY}.ics`);
  assert.ok(city.includes('X-WR-CALNAME:Harbor Point: city and county prosecutor election dates\r\n'));
  const cityEvents = vevents(city);
  const countyEvents = vevents(county);
  // Each county event appears unchanged: same UID, SEQUENCE and SUMMARY (and every other line).
  for (const ev of countyEvents) assert.ok(cityEvents.includes(ev), `county event ${field(ev, 'UID')} copied unchanged`);
  const own = cityEvents.filter((ev) => field(ev, 'UID').startsWith(`${CITY}-`));
  assert.equal(own.length, 2, 'two verified city dates');
  assert.equal(cityEvents.length, own.length + countyEvents.length);
  const dates = cityEvents.map((ev) => field(ev, 'DTSTART'));
  assert.deepEqual(dates, [...dates].sort(), 'sorted by date');
  assert.ok(own.every((ev) => field(ev, 'SUMMARY').includes('City Attorney (City of Harbor Point)')));
  // The calendar section offers the feed even though most dates come from the county.
  assert.ok(sectionOf(read(out, `en/j/${CITY}/index.html`), 'calendar').includes(`cal/en/${CITY}.ics`));
});

test('city feed: on the same date the city event comes first', () => {
  const { out } = mutatedBuild(({ edit }) => edit(`elections/${CITY}.json`, (el) => {
    const d = { v: '2027-06-08', src: ['s3'], status: 'verified' };
    el.next_election.contests.push({ contest_id: `${CITY}-2027-special`, type: 'special', party: null, date: d });
    el.next_election.key_dates.push({ id: `${CITY}-2027-special-election_day`, contest_id: `${CITY}-2027-special`, kind: 'election_day', date: d, time_local: null, note_code: null, rev: 0 });
  }), { langs: ['en'] });
  const uids = vevents(read(out, `cal/en/${CITY}.ics`)).filter((ev) => field(ev, 'DTSTART').endsWith('20270608')).map((ev) => field(ev, 'UID'));
  assert.deepEqual(uids, [
    `${CITY}-2027-special-election_day@da-voter-guide`,
    `${COUNTY}-2027-primary-dem-mail_ballot_return_deadline@da-voter-guide`,
    `${COUNTY}-2027-primary-dem-election_day@da-voter-guide`,
  ]);
});

test('county feeds are byte-identical with and without the city record', () => {
  const { out: a } = fixtureBuild();
  const { out: b } = withoutCity();
  for (const l of languages) {
    for (const id of ['xx-alpha', 'xx-bravo', 'xx-charlie', 'xx-delta']) {
      let x = null;
      try { x = read(b, `cal/${l.code}/${id}.ics`); } catch { continue; }
      assert.equal(read(a, `cal/${l.code}/${id}.ics`), x, `${l.code}/${id}.ics`);
    }
  }
});

test('mergeCityCounty: stable sort, city first on ties', () => {
  const c = [{ id: 'c1', date: '2027-06-08' }, { id: 'c2', date: '2027-01-01' }];
  const k = [{ id: 'k1', date: '2027-06-08' }, { id: 'k2', date: '2026-12-31' }, { id: 'k3', date: '2027-06-08' }];
  assert.deepEqual(mergeCityCounty(c, k).map((e) => e.id), ['k2', 'c2', 'c1', 'k1', 'k3']);
  assert.deepEqual(mergeCityCounty([], k).map((e) => e.id), ['k2', 'k1', 'k3']);
});

// ---- incumbent_elect (plan-round3 3.2) ----------------------------------------------

const factsOf = (page) => sectionOf(page, 'overview').slice(0, sectionOf(page, 'overview').indexOf('</table>'));
// A ui.json sentence as the page renders it: the text escaped, then the
// placeholders filled with already rendered HTML.
const fill = (s, params) => esc(s).replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m));

for (const code of ['en', 'ar', 'fa', 'hmn']) {
  test(`incumbent_elect before and after the start date (${code})`, () => {
    const lang = languages.find((l) => l.code === code);
    assert.ok(lang, code);
    const t = ui(code);
    const fmt = makeFormatter(lang);
    const b = (x) => (lang.dir === 'rtl' ? `<bdi>${x}</bdi>` : x);
    // Before: the build date of the fixture is 2026-12-13.
    const { out } = fixtureBuild();
    const before = factsOf(read(out, `${code}/j/${CITY}/index.html`));
    const line = fill(t['jur.incumbent_elect.line'], {
      name: b('Morgan Sample'), election_date: b(fmt.date('2026-11-03')), date: b(fmt.date('2027-01-04')),
    });
    assert.ok(before.includes(`<tr class="incumbent-elect"><th scope="row">${esc(t['jur.incumbent_elect.label'])}</th><td>${line}<sup class="cite">`), `${code}: elect line`);
    assert.ok(before.includes('Robin Example'), `${code}: current officeholder still shown`);
    // On the start date: the winner is shown as the officeholder and the line is gone.
    const { out: o2 } = fixtureBuild({}, { today: '2027-01-04', langs: [...new Set(['en', code])] });
    const after = factsOf(read(o2, `${code}/j/${CITY}/index.html`));
    assert.ok(!after.includes('incumbent-elect'), `${code}: no elect line`);
    assert.ok(!after.includes('Robin Example'), `${code}: previous officeholder gone`);
    assert.ok(after.includes(`<th scope="row">${esc(t['jur.incumbent.name'])}</th><td>${b('Morgan Sample')}<sup`), `${code}: new officeholder`);
    assert.ok(after.includes(`<th scope="row">${esc(t['jur.incumbent.since'])}</th><td>${b(fmt.date('2027-01-04'))}<sup`), `${code}: since = takes_office`);
    assert.ok(after.includes(`<th scope="row">${esc(t['jur.incumbent.how'])}</th><td>${esc(t['how.elected'])}<sup`), `${code}: how = elected`);
  });
}

test('incumbent_elect: the start date has to be verified before the page switches', () => {
  const { out } = mutatedBuild(({ edit }) => edit(`elections/${CITY}.json`, (el) => {
    el.incumbent_elect.takes_office = { v: null, src: [], status: 'unverified' };
  }), { langs: ['en', 'hmn'], today: '2027-06-01' });
  const facts = factsOf(read(out, `en/j/${CITY}/index.html`));
  assert.ok(facts.includes('Morgan Sample won the election held on November 3, 2026. The date the new term starts is not yet verified.'));
  assert.ok(facts.includes('<td>Robin Example<sup'));
  const hmn = ui('hmn');
  const fmt = makeFormatter(languages.find((l) => l.code === 'hmn'));
  assert.ok(factsOf(read(out, `hmn/j/${CITY}/index.html`)).includes(fill(hmn['jur.incumbent_elect.line_no_date'], {
    name: 'Morgan Sample', election_date: fmt.date('2026-11-03'),
  })));
});

test('officeholderView: the switch rules', () => {
  const v = (x) => ({ v: x, src: ['s1'], status: 'verified' });
  const el = {
    incumbent: { name: v('Old'), since: v('2020-01-01'), how: v('elected') },
    incumbent_elect: { name: v('New'), takes_office: v('2027-01-04'), contest_id: 'c' },
    history: [{ contests: [{ contest_id: 'c', date: v('2026-11-03') }] }],
  };
  assert.equal(officeholderView(el, '2027-01-03').incumbent.name.v, 'Old');
  assert.equal(officeholderView(el, '2027-01-03').elect.electionDate, '2026-11-03');
  const after = officeholderView(el, '2027-01-04');
  assert.equal(after.incumbent.name.v, 'New');
  assert.deepEqual(after.incumbent.since, v('2027-01-04'));
  assert.deepEqual(after.incumbent.how, { v: 'elected', src: ['s1'], status: 'verified' });
  assert.equal(after.elect, null);
  const unnamed = structuredClone(el);
  unnamed.incumbent_elect.name.status = 'secondary';
  assert.deepEqual(officeholderView(unnamed, '2027-02-01'), { incumbent: el.incumbent, elect: null, promoted: false });
  assert.deepEqual(officeholderView({ incumbent: el.incumbent }, '2027-02-01').incumbent, el.incumbent);
});

test('--today: parsed and checked', () => {
  assert.equal(parseArgs(['--today', '2027-01-04']).today, '2027-01-04');
  assert.equal(parseArgs([]).today, null);
  assert.throws(() => parseArgs(['--today', '2027-1-4']), /--today/);
  assert.throws(() => build({ out: join(tmpdir(), 'unused'), data: FIXTURES, today: 'soon' }, { SOURCE_DATE_EPOCH: EPOCH }), /--today/);
});

// ---- case scope (plan-round3 2.7) ------------------------------------------------------

test('case scope: one table shared with scripts/update/scoring.py', () => {
  const file = JSON.parse(readFileSync(join(ROOT, 'src', 'case-scope.json'), 'utf8'));
  assert.deepEqual(CASE_SCOPE, file);
  assert.deepEqual([...scopeNotApplicable({ case_scope: 'misdemeanor_only' })].sort(), ['death_penalty', 'juvenile']);
  assert.equal(scopeNotApplicable({}).size, 0);
  assert.equal(caseScopeOf({}), 'felony_and_misdemeanor');
  assert.ok(isCity({ unit_type: 'city' }) && !isCity({ unit_type: 'county' }));
  const rubric = JSON.parse(readFileSync(join(ROOT, 'data', 'rubric.json'), 'utf8'));
  const codes = new Set(rubric.dimensions.map((d) => d.code));
  for (const list of Object.values(CASE_SCOPE.not_applicable)) for (const c of list) assert.ok(codes.has(c), c);
  assert.match(readFileSync(join(ROOT, 'scripts', 'update', 'scoring.py'), 'utf8'), /"src" \/ "case-scope\.json"/);
});

test('index section: dimensions outside the case scope show index.na_scope', () => {
  const cand = `${CITY}-2030-sample-morgan`;
  const { out } = mutatedBuild(({ edit, write }) => {
    const alphaCands = JSON.parse(readFileSync(join(FIXTURES, 'candidates', 'xx-alpha.json'), 'utf8'));
    const base = alphaCands.candidates.find((c) => c.id === 'xx-alpha-2027-example-avery');
    write(`candidates/${CITY}.json`, {
      ...alphaCands, jurisdiction_id: CITY, cycle: 2030,
      candidates: [{ ...base, id: cand, name: 'Morgan Sample', party: { v: null, src: [], status: 'unverified' }, contest_ids: [`${CITY}-2030-primary`] }],
    });
    const score = JSON.parse(readFileSync(join(FIXTURES, 'scores', 'xx-alpha-2027-example-avery.json'), 'utf8'));
    score.candidate_id = cand;
    // Even a score file that holds a value for these two is shown as not applicable.
    score.dimensions.juvenile = { score: 3, confidence: 'medium', evidence_ids: ['e1'], rationale_en: 'Fixture rationale.' };
    write(`scores/${cand}.json`, score);
    const ev = JSON.parse(readFileSync(join(FIXTURES, 'evidence', 'xx-alpha-2027-example-avery.json'), 'utf8'));
    ev.candidate_id = cand;
    write(`evidence/${cand}.json`, ev);
  }, { langs: ['en'] });
  const ix = sectionOf(read(out, `en/j/${CITY}/index.html`), 'index');
  // Dimension rows in rubric order: [label, value].
  const rows = (html) => [...html.matchAll(/<tr><th scope="row">([^<]*)<\/th><td>([^<]*)/g)].map((m) => [m[1], m[2]]);
  const cityRows = new Map(rows(ix));
  const rubric = JSON.parse(readFileSync(join(ROOT, 'data', 'rubric.json'), 'utf8'));
  const order = rubric.dimensions.filter((d) => d.group === 'composite').map((d) => d.code);
  const names = rows(ix).slice(0, order.length).map(([name]) => name);
  const byCode = new Map(order.map((c, i) => [c, names[i]]));
  for (const c of ['juvenile', 'death_penalty']) assert.equal(cityRows.get(byCode.get(c)), esc(en['index.na_scope']), `${c} not applicable`);
  for (const c of ['bail', 'enhancements']) assert.notEqual(cityRows.get(byCode.get(c)), esc(en['index.na_scope']), `${c} still applies`);
  assert.equal(cityRows.get(byCode.get('bail')), '2');
  assert.ok(ix.includes(esc(en['index.city_note'])));
  // A county page never shows the scope rule.
  const county = sectionOf(read(out, `en/j/${COUNTY}/index.html`), 'index');
  assert.ok(!county.includes(esc(en['index.na_scope'])));
  assert.ok(!county.includes(esc(en['index.city_note'])));
});

// ---- analytics ids (plan-round3 2.5) ---------------------------------------------------

test('analytics client and Worker accept city jurisdiction ids', () => {
  for (const id of [CITY, 'ca-los-angeles-city', 'ca-san-diego-city', 'wa-seattle-city', 'ca-long-beach-city']) {
    assert.deepEqual(cleanProps('page_view', { page_type: 'jurisdiction', jurisdiction_id: id }), { page_type: 'jurisdiction', jurisdiction_id: id });
    const ev = { v: 1, n: 'calendar_action', sid: 'A'.repeat(22), seq: 0, lang: 'en', bl: 'en', dc: 'm', ref: '', p: { jurisdiction_id: id, action: 'download' } };
    assert.ok(validateEvent(ev), `${id}: Worker accepts`);
  }
});
