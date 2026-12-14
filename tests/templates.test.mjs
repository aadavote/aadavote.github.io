// Unit tests for template helpers: party labels and the state cycle note.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadI18n, forLang, loadLanguages } from '../build/lib/i18n.mjs';
import { makeFormatter } from '../build/lib/format.mjs';
import { partyLabel, partyText, contestLabel } from '../src/templates/parts.mjs';
import { cycleNoteFits } from '../src/templates/jurisdiction.mjs';
import { ROOT, FIXTURES } from './helpers.mjs';

const languages = loadLanguages(ROOT);
const I = loadI18n({ root: ROOT, dataDir: FIXTURES, languages });
const ctxFor = (code) => {
  const lang = languages.find((l) => l.code === code);
  return { L: forLang(I, lang), fmt: makeFormatter(lang) };
};
const ui = (code) => JSON.parse(readFileSync(join(ROOT, 'i18n', code, 'ui.json'), 'utf8'));

test('partyText: code, English party name, fusion list and unknown ballot line', () => {
  const en = ctxFor('en');
  assert.equal(partyText(en, 'DEM'), 'Democratic');
  assert.equal(partyText(en, 'Democratic'), 'Democratic');
  assert.equal(partyText(en, 'republican'), 'Republican', 'names match without regard to case');
  assert.equal(partyText(en, 'Democratic / Working Families'), 'Democratic / Working Families');
  assert.equal(partyText(en, 'Public Safety'), 'Public Safety', 'a ballot line without a code is shown as written');
  const zh = ctxFor('zh-hans');
  const z = ui('zh-hans');
  assert.equal(partyText(zh, 'DEM'), z['party.DEM']);
  assert.equal(partyText(zh, 'Democratic'), z['party.DEM']);
  assert.equal(partyText(zh, 'Democratic / Working Families'), `${z['party.DEM']} / ${z['party.WFP']}`);
  assert.equal(partyText(zh, 'Republican / Public Safety'), `${z['party.REP']} / Public Safety`);
  assert.equal(contestLabel(zh, { type: 'primary', party: 'Democratic' }), contestLabel(zh, { type: 'primary', party: 'DEM' }));
});

test('partyLabel: translated HTML, unknown lines isolated on RTL pages, null shows unknown', () => {
  const en = ctxFor('en');
  assert.equal(partyLabel(en, 'WFP').s, 'Working Families');
  assert.equal(partyLabel(en, 'Democratic / Working Families').s, 'Democratic / Working Families');
  assert.equal(partyLabel(en, 'Public <Safety>').s, 'Public &lt;Safety&gt;', 'raw ballot line text is escaped');
  assert.equal(partyLabel(en, null).s, en.L.t('status.unknown').s);
  const ar = ctxFor('ar');
  const a = ui('ar');
  assert.equal(partyLabel(ar, 'Democratic / Public Safety').s, `${a['party.DEM']} / <bdi>Public Safety</bdi>`);
  assert.ok(!partyLabel(ar, 'DEM / WFP').s.includes('lang="en"'), 'translated party names need no English fallback');
});

test('cycleNoteFits: the state cycle note is dropped when the next election year contradicts it', () => {
  const el = (v, status = 'verified') => ({ next_election: { cycle: { v, src: [], status } } });
  assert.equal(cycleNoteFits('presidential_years', el(2028)), true);
  assert.equal(cycleNoteFits('presidential_years', el(2030)), false);
  assert.equal(cycleNoteFits('presidential_years', el(2030, 'unverified')), false, 'an expected year counts too');
  assert.equal(cycleNoteFits('midterm_years', el(2026)), true);
  assert.equal(cycleNoteFits('midterm_years', el(2028)), false);
  assert.equal(cycleNoteFits('odd_years', el(2027)), true);
  assert.equal(cycleNoteFits('odd_years', el(2028)), false);
  assert.equal(cycleNoteFits('mixed', el(2027)), true);
  assert.equal(cycleNoteFits('presidential_years', el(null)), true, 'no year: keep the note');
  assert.equal(cycleNoteFits('presidential_years', null), true);
});
