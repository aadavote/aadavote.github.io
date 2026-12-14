import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  margin, nAdd, nSwitch, nRunoff, shareRange, turnout, rolloff, unvoted, scenarios, band,
  selectReference, computeVotes, eligibleCycles, contestTotal, excludedAsReference,
} from '../build/lib/votes.mjs';
import { FIXTURES } from './helpers.mjs';

const el = (id) => JSON.parse(readFileSync(join(FIXTURES, 'elections', `${id}.json`), 'utf8'));
const jur = (id) => JSON.parse(readFileSync(join(FIXTURES, 'jurisdictions.json'), 'utf8')).jurisdictions.find((j) => j.id === id);
const V = (v, status = 'verified') => ({ v, src: ['s1'], status });
const contest = (id, type, cands, T, o = {}) => ({
  contest_id: id, type, party: o.party || null, date: V(o.date || '2024-11-05'), system: o.system || 'plurality',
  candidates: cands.map(([name, votes, win]) => ({ name, party: null, incumbent: false, winner: !!win, votes: votes === null ? null : V(votes) })),
  total_votes: T === null ? { v: null, src: [], status: 'unverified' } : V(T), ballots_cast: o.B ? V(o.B) : null,
  uncontested: cands.length < 2, rcv_final_round: !!o.rcv, decided_office: o.decided !== false,
});

test('formulas: margin, new votes, changed votes, runoff', () => {
  assert.equal(margin(101000, 99000), 2000);
  assert.equal(nAdd(2000), 2001);
  assert.equal(nSwitch(2000), 1001);
  assert.equal(nSwitch(2001), 1001);
  assert.equal(nSwitch(1), 1);
  assert.equal(nSwitch(0), 1);
  assert.equal(nRunoff(55000, 100000), 10000);
  assert.equal(nRunoff(40000, 100000), 0, 'never negative');
});

test('formulas: share with MOE range, turnout, roll-off, scenarios', () => {
  const r = shareRange(2001, 60000, 1500);
  assert.equal(r.s, 2001 / 60000);
  assert.equal(r.lo, 2001 / 61500);
  assert.equal(r.hi, 2001 / 58500);
  assert.equal(shareRange(10, 100, 200).hi, null, 'unbounded when A - e <= 0');
  assert.equal(shareRange(10, null, 5), null);
  assert.equal(shareRange(10, 100, null).lo, 0.1);
  assert.equal(turnout(200000, 320000), 0.625);
  assert.equal(turnout(1, 0), null);
  assert.ok(Math.abs(rolloff(200000, 210000) - (1 - 200000 / 210000)) < 1e-12);
  assert.equal(rolloff(1, null), null);
  assert.equal(unvoted(60000, 1.0, 0.625), 22500);
  assert.equal(unvoted(60000, 1.0, 1.2), 0, 'participation capped at 100%');
  const sc = scenarios(2001, 60000, 0.625);
  assert.deepEqual(sc.map((s) => s.rho), [0.6, 0.8, 1.0]);
  assert.equal(sc[0].U, 60000 * (1 - 0.375));
  assert.equal(sc[2].share, 2001 / 22500);
  assert.equal(scenarios(5, 100, 2)[2].share, null, 'no unvoted voters: share is null');
});

test('bands use inclusive upper bounds', () => {
  assert.equal(band(0.05), 'le5');
  assert.equal(band(0.0501), '5to25');
  assert.equal(band(0.25), '5to25');
  assert.equal(band(1), '25to100');
  assert.equal(band(1.01), 'gt100');
  assert.equal(band(null), 'na');
});

test('reference rule: contested general is chosen when it is the closest contest', () => {
  const r = computeVotes(el('xx-alpha').history, jur('xx-alpha').census, 'closed');
  assert.equal(r.status, 'ok');
  assert.equal(r.reference.contest_id, 'xx-alpha-2023-general');
  assert.equal(r.reference.M, 2000);
  assert.equal(r.reference.n_add, 2001);
  assert.equal(r.reference.n_switch, 1001);
  assert.equal(r.reference.n_runoff, null);
  assert.equal(r.reference.closedPrimaryCaveat, false, 'caveat only for primaries');
  assert.equal(r.reference.turnout, 200000 / 320000);
  assert.ok(r.reference.rolloff > 0);
});

test('reference rule: a decisive primary is chosen and gets the closed-primary caveat', () => {
  const r = computeVotes(el('xx-bravo').history, jur('xx-bravo').census, 'closed');
  assert.equal(r.reference.contest_id, 'xx-bravo-2024-primary-dem');
  assert.equal(r.reference.M, 2000);
  assert.equal(r.reference.closedPrimaryCaveat, true);
  const open = computeVotes(el('xx-bravo').history, jur('xx-bravo').census, 'open');
  assert.equal(open.reference.closedPrimaryCaveat, false);
});

test('reference rule: majority-rule primary won outright gives 2W - T', () => {
  const r = computeVotes(el('xx-charlie').history, jur('xx-charlie').census, 'nonpartisan');
  assert.equal(r.reference.contest_id, 'xx-charlie-2022-primary');
  assert.equal(r.reference.n_runoff, 2 * 55000 - 100000);
  assert.deepEqual(r.reference.shares.n_runoff, shareRange(10000, 50000, 1200));
});

test('reference rule: uncontested cycle looks back to the latest contested cycle; recall is ignored', () => {
  const r = computeVotes(el('xx-delta').history, jur('xx-delta').census, 'open');
  assert.equal(r.status, 'ok');
  assert.equal(r.uncontested.cycle, 2024);
  assert.equal(r.uncontested.T, 90000);
  assert.equal(r.uncontested.ratio, 14000 / 90000);
  assert.equal(r.reference.cycle, 2020);
  assert.equal(r.reference.M, 20000);
  assert.equal(r.reference.rolloff, null, 'no ballots_cast');
  assert.ok(!eligibleCycles(el('xx-delta').history).some((c) => c.kind === 'recall'));
});

test('reference rule: uncontested with no contested cycle within three lookbacks', () => {
  const r = computeVotes(el('xx-golf').history, jur('xx-golf').census, 'closed');
  assert.equal(r.status, 'uncontested_only');
  assert.equal(r.reason, 'no_contested_in_lookback');
  assert.equal(r.reference, null);
  assert.equal(r.uncontested.T, 70000);
  // A contested cycle four cycles back is out of reach.
  const h = [2024, 2020, 2016, 2012].map((y) => ({ cycle: y, kind: 'regular', contests: [contest(`xx-a-${y}-general`, 'general', [['A', 100, true]], 100)] }));
  h.push({ cycle: 2008, kind: 'regular', contests: [contest('xx-a-2008-general', 'general', [['A', 60, true], ['B', 40]], 100)] });
  assert.equal(selectReference(h).status, 'uncontested_only');
  h.splice(3, 1); // now 2008 is the third lookback
  assert.equal(selectReference(h).status, 'ok');
});

test('reference rule: ranked-choice uses final-round votes and carries the secondary flag', () => {
  const r = computeVotes(el('xx-echo').history, jur('xx-echo').census, 'not_applicable');
  assert.equal(r.reference.rcv, true);
  assert.equal(r.reference.M, 2000);
  assert.equal(r.reference.secondary, true);
});

test('reference rule: missing verified votes means nothing is calculated', () => {
  const h = [{ cycle: 2024, kind: 'regular', contests: [contest('xx-a-2024-general', 'general', [['A', 60, true], ['B', null]], 100)] }];
  const r = selectReference(h);
  assert.equal(r.status, 'not_computed');
  assert.equal(r.reason, 'missing_votes');
  // No official total and one candidate's votes missing: no total is derived.
  const h2 = [{ cycle: 2024, kind: 'regular', contests: [contest('xx-a-2024-general', 'general', [['A', 60, true], ['B', 40], ['C', null]], null)] }];
  assert.equal(selectReference(h2).reason, 'missing_votes');
  assert.equal(selectReference([]).reason, 'no_history');
  const h3 = [{ cycle: 2024, kind: 'regular', contests: [contest('xx-a-2024-primary', 'primary', [['A', 60, true], ['B', 40]], 100, { decided: false })] }];
  assert.equal(selectReference(h3).reason, 'no_complete_cycle');
});

test('reference rule: contests without the eventual winner are ignored, closest margin wins', () => {
  const h = [{ cycle: 2024, kind: 'regular', contests: [
    contest('xx-a-2024-primary-dem', 'primary', [['A', 600, true], ['B', 400]], 1000, { decided: false, party: 'DEM' }),
    contest('xx-a-2024-primary-rep', 'primary', [['C', 501, true], ['D', 499]], 1000, { decided: false, party: 'REP' }),
    contest('xx-a-2024-general', 'general', [['A', 7000, true], ['C', 3000]], 10000),
  ] }];
  const r = selectReference(h);
  assert.equal(r.pick.contest.contest_id, 'xx-a-2024-primary-dem', 'REP primary is closer but the winner was not on it');
});

test('a more recent special election is used before an older regular cycle', () => {
  const h = [
    { cycle: 2024, kind: 'regular', contests: [contest('xx-a-2024-general', 'general', [['A', 600, true], ['B', 400]], 1000)] },
    { cycle: 2026, kind: 'special', contests: [contest('xx-a-2026-special', 'special', [['E', 520, true], ['F', 480]], 1000, { date: '2026-06-02' })] },
  ];
  assert.equal(selectReference(h).cycle.cycle, 2026);
});
