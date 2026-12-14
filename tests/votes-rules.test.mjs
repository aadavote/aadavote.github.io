// Plan 21.3 (derived contest total) and 21.4 (reference-contest exclusions).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { computeVotes, selectReference, contestTotal, excludedAsReference } from '../build/lib/votes.mjs';
import { FIXTURES } from './helpers.mjs';

const V = (v, status = 'verified') => ({ v, src: ['s1'], status });
const NOTOTAL = { v: null, src: [], status: 'unverified' };
// cands: [name, votes | null, winnerFlag]
const contest = (id, type, cands, T, o = {}) => ({
  contest_id: id, type, party: o.party || null, date: V(o.date || '2024-11-05'), system: o.system || 'plurality',
  candidates: cands.map(([name, votes, win]) => ({
    name, party: null, incumbent: false, winner: !!win,
    votes: votes === null ? { v: null, src: [], status: 'unverified' } : V(votes, o.voteStatus || 'verified'),
  })),
  total_votes: T === null ? NOTOTAL : V(T), ballots_cast: o.B ? V(o.B) : null,
  uncontested: cands.length < 2, rcv_final_round: false, decided_office: o.decided !== false,
});
const cycle = (y, contests, kind = 'regular') => ({ cycle: y, kind, contests });
const census = JSON.parse(readFileSync(join(FIXTURES, 'jurisdictions.json'), 'utf8')).jurisdictions[0].census;

test('derived total: null total_votes with complete candidate votes gives T = sum and sets the flag', () => {
  const c = contest('xx-a-2024-general', 'general', [['A', 6000, true], ['B', 3000], ['C', 1000]], null, { B: 12000 });
  assert.deepEqual(contestTotal(c), { T: 10000, derived: true, secondary: false });
  const r = computeVotes([cycle(2024, [c])], census, 'open');
  assert.equal(r.status, 'ok');
  assert.equal(r.reference.T, 10000);
  assert.equal(r.reference.totalDerived, true);
  assert.equal(r.reference.M, 3000);
  assert.equal(r.reference.marginPct, 0.3);
  assert.equal(r.reference.turnout, 10000 / census.cvap_total);
  assert.equal(r.reference.rolloff, 1 - 10000 / 12000, 'B is used as given; T is the derived sum');
  // An official total is used as printed and is not flagged.
  const official = contest('xx-a-2024-general', 'general', [['A', 6000, true], ['B', 3000]], 9500);
  assert.deepEqual(contestTotal(official), { T: 9500, derived: false, secondary: false });
  assert.equal(computeVotes([cycle(2024, [official])], census, 'open').reference.totalDerived, false);
});

test('derived total: a secondary candidate count marks the result as secondary', () => {
  const c = contest('xx-a-2024-general', 'general', [['A', 600, true], ['B', 400]], null, { voteStatus: 'secondary' });
  assert.equal(contestTotal(c).secondary, true);
  assert.equal(computeVotes([cycle(2024, [c])], census, 'open').reference.secondary, true);
});

test('derived total: one candidate with missing votes means no total and no calculation', () => {
  const c = contest('xx-a-2024-general', 'general', [['A', 6000, true], ['B', 3000], ['C', null]], null);
  assert.equal(contestTotal(c), null);
  const r = computeVotes([cycle(2024, [c])], census, 'open');
  assert.equal(r.status, 'not_computed');
  assert.equal(r.reason, 'missing_votes');
  assert.equal(r.reference, null);
});

test('derived total: the runoff formula and the decisive-contest choice use the derived T', () => {
  // Majority primary won outright: 2W - T with T derived (W = 550, T = 1000).
  const p = contest('xx-a-2024-primary', 'primary', [['A', 550, true], ['B', 300], ['C', 150]], null, { system: 'majority' });
  const r = computeVotes([cycle(2024, [p])], census, 'nonpartisan');
  assert.equal(r.reference.T, 1000);
  assert.equal(r.reference.n_runoff, 100);
  // Two contests: the derived-total contest has the smaller margin share and is chosen.
  const dem = contest('xx-a-2024-primary-dem', 'primary', [['A', 510, true], ['B', 490]], null, { party: 'DEM', decided: false });
  const gen = contest('xx-a-2024-general', 'general', [['A', 700, true], ['C', 300]], 1000);
  const s = selectReference([cycle(2024, [dem, gen])]);
  assert.equal(s.pick.contest.contest_id, 'xx-a-2024-primary-dem');
  assert.equal(s.pick.total.derived, true);
});

test('derived total: the T shown for an uncontested cycle is derived and flagged', () => {
  const unc = contest('xx-a-2024-general', 'general', [['A', 5000, true]], null);
  const old = contest('xx-a-2020-general', 'general', [['A', 600, true], ['B', 400]], 1000, { date: '2020-11-03' });
  const r = computeVotes([cycle(2024, [unc]), cycle(2020, [old])], census, 'open');
  assert.equal(r.uncontested.T, 5000);
  assert.equal(r.uncontested.totalDerived, true);
  assert.equal(r.uncontested.ratio, census.asian_cvap / 5000);
  assert.equal(r.reference.totalDerived, false);
  // Without any candidate votes no T is shown.
  const none = contest('xx-a-2024-general', 'general', [['A', null, true]], null);
  const r2 = computeVotes([cycle(2024, [none]), cycle(2020, [old])], census, 'open');
  assert.equal(r2.uncontested.T, null);
  assert.equal(r2.uncontested.totalDerived, false);
});

test('reference rule: a nonpartisan primary that did not decide the office is never the reference', () => {
  // The primary margin share (0.05) is smaller than the general's (0.2) but it only advanced candidates.
  const prim = contest('xx-a-2024-primary', 'primary', [['A', 400, true], ['B', 350], ['C', 250]], 1000, { decided: false });
  const gen = contest('xx-a-2024-general', 'general', [['A', 600, true], ['B', 400]], 1000);
  assert.equal(excludedAsReference(prim, 'A'), 'advancing_primary');
  assert.equal(excludedAsReference(gen, 'A'), null);
  const s = selectReference([cycle(2024, [prim, gen])]);
  assert.equal(s.status, 'ok');
  assert.equal(s.pick.contest.contest_id, 'xx-a-2024-general');
  // A party primary with decided_office false stays eligible.
  const dem = contest('xx-a-2024-primary-dem', 'primary', [['A', 520, true], ['D', 480]], 1000, { party: 'DEM', decided: false });
  assert.equal(excludedAsReference(dem, 'A'), null);
  // A nonpartisan primary that decided the office (majority won outright) stays eligible.
  const maj = contest('xx-a-2024-primary', 'primary', [['A', 600, true], ['B', 400]], 1000, { system: 'majority' });
  assert.equal(excludedAsReference(maj, 'A'), null);
});

test('reference rule: a contest the eventual winner lost is never the reference', () => {
  // B finished first in the primary (flagged winner) and lost the general to A.
  const prim = contest('xx-a-2024-primary-dem', 'primary', [['B', 510, true], ['A', 490]], 1000, { party: 'DEM', decided: false });
  const gen = contest('xx-a-2024-general', 'general', [['A', 700, true], ['B', 300]], 1000);
  assert.equal(excludedAsReference(prim, 'A'), 'winner_lost');
  assert.equal(selectReference([cycle(2024, [prim, gen])]).pick.contest.contest_id, 'xx-a-2024-general');
  // Without a winner flag the top vote-getter counts as the contest winner.
  const noFlag = contest('xx-a-2024-primary-dem', 'primary', [['B', 510], ['A', 490]], 1000, { party: 'DEM', decided: false });
  assert.equal(excludedAsReference(noFlag, 'A'), 'winner_lost');
  assert.equal(selectReference([cycle(2024, [noFlag, gen])]).pick.contest.contest_id, 'xx-a-2024-general');
});

test('reference rule: a cycle whose only contested contests are excluded counts as uncontested', () => {
  // 2024: top-two primary (excluded) and an uncontested general. Look back to 2020.
  const prim = contest('xx-a-2024-primary', 'primary', [['A', 700, true], ['B', 300]], 1000, { decided: false });
  const gen = contest('xx-a-2024-general', 'general', [['A', 900, true]], 900);
  const old = contest('xx-a-2020-general', 'general', [['A', 550, true], ['C', 450]], 1000, { date: '2020-11-03' });
  const r = computeVotes([cycle(2024, [prim, gen]), cycle(2020, [old])], census, 'top_two');
  assert.equal(r.status, 'ok');
  assert.equal(r.uncontested.cycle, 2024);
  assert.equal(r.uncontested.contest_id, 'xx-a-2024-general');
  assert.equal(r.reference.cycle, 2020);
  assert.equal(r.reference.M, 100);
  // Lookback limit still applies: no contested cycle within three cycles.
  const only = computeVotes([cycle(2024, [prim, gen])], census, 'top_two');
  assert.equal(only.status, 'uncontested_only');
  assert.equal(only.reason, 'no_contested_in_lookback');
});

test('reference rule: an excluded contest with missing votes does not block the calculation', () => {
  const prim = contest('xx-a-2024-primary', 'primary', [['A', 400, true], ['B', null], ['C', 250]], null, { decided: false });
  const gen = contest('xx-a-2024-general', 'general', [['A', 600, true], ['B', 400]], null);
  const r = computeVotes([cycle(2024, [prim, gen])], census, 'top_two');
  assert.equal(r.status, 'ok');
  assert.equal(r.reference.contest_id, 'xx-a-2024-general');
  assert.equal(r.reference.T, 1000);
  // A remaining contest with missing votes still stops the calculation.
  const dem = contest('xx-a-2024-primary-dem', 'primary', [['A', 400, true], ['D', null]], null, { party: 'DEM', decided: false });
  assert.equal(selectReference([cycle(2024, [dem, gen])]).reason, 'missing_votes');
});

test('reference rule: recall cycles are still ignored', () => {
  const rec = contest('xx-a-2025-recall', 'recall', [['Yes', 600, true], ['No', 400]], null, { date: '2025-06-01' });
  const gen = contest('xx-a-2024-general', 'general', [['A', 600, true], ['B', 400]], null);
  const s = selectReference([cycle(2025, [rec], 'recall'), cycle(2024, [gen])]);
  assert.equal(s.cycle.cycle, 2024);
});
