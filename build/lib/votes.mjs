// "Votes needed to change the outcome" (plan section 7).
// Pure functions only: no I/O, no formatting.

export const RHOS = [0.6, 0.8, 1.0];
export const MAX_LOOKBACK = 3;

// --- 7.3 formulas -----------------------------------------------------------

export function margin(W, R) { return W - R; }
export function nAdd(M) { return M + 1; }
export function nSwitch(M) { return Math.floor(M / 2) + 1; }
export function nRunoff(W, T) { return Math.max(0, 2 * W - T); }

// Share of Asian CVAP with the MOE range [N/(A+e), N/(A-e)].
// hi is null when A - e <= 0 (range unbounded).
export function shareRange(N, A, e) {
  if (!isNum(N) || !isNum(A) || A <= 0) return null;
  const moe = isNum(e) && e > 0 ? e : 0;
  return {
    s: N / A,
    lo: N / (A + moe),
    hi: A - moe > 0 ? N / (A - moe) : null,
  };
}

export function turnout(T, CV) {
  return isNum(T) && isNum(CV) && CV > 0 ? T / CV : null;
}

export function rolloff(T, B) {
  return isNum(T) && isNum(B) && B > 0 ? 1 - T / B : null;
}

// 7.4 labeled scenarios: Asian participation = rho * tau.
export function unvoted(A, rho, tau) {
  return A * (1 - Math.min(1, rho * tau));
}

export function scenarios(N, A, tau, rhos = RHOS) {
  if (!isNum(N) || !isNum(A) || !isNum(tau)) return [];
  return rhos.map((rho) => {
    const U = unvoted(A, rho, tau);
    return { rho, participation: Math.min(1, rho * tau), U, share: U > 0 ? N / U : null };
  });
}

// Places-page band by share s (inclusive upper bounds).
export function band(s) {
  if (!isNum(s)) return 'na';
  if (s <= 0.05) return 'le5';
  if (s <= 0.25) return '5to25';
  if (s <= 1) return '25to100';
  return 'gt100';
}

// --- helpers ----------------------------------------------------------------

function isNum(x) { return typeof x === 'number' && Number.isFinite(x); }

// A sourced value is usable for computation when it is verified or secondary
// and non-null. Secondary use is reported so the page can mark it.
export function usable(sv) {
  return !!sv && sv.v !== null && sv.v !== undefined && (sv.status === 'verified' || sv.status === 'secondary');
}

function norm(name) { return String(name || '').trim().toLowerCase().replace(/\s+/g, ' '); }

function dateOf(contest) {
  return contest && contest.date && contest.date.v ? String(contest.date.v) : '';
}

// Candidates with votes, sorted by votes desc. Ties keep the flagged winner first.
function ranked(contest) {
  const cands = (contest.candidates || []).slice();
  return cands.sort((a, b) => {
    const va = a.votes && isNum(a.votes.v) ? a.votes.v : -1;
    const vb = b.votes && isNum(b.votes.v) ? b.votes.v : -1;
    if (vb !== va) return vb - va;
    return (b.winner ? 1 : 0) - (a.winner ? 1 : 0);
  });
}

function contestWinner(contest) {
  const flagged = (contest.candidates || []).filter((c) => c.winner);
  if (flagged.length === 1) return flagged[0];
  const r = ranked(contest);
  return r.length ? r[0] : null;
}

// The final office winner of a cycle: winner of the latest contest with
// decided_office true. A cycle without one is not complete.
export function finalWinner(cycle) {
  const decided = (cycle.contests || []).filter((c) => c.decided_office);
  if (!decided.length) return null;
  decided.sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
  const w = contestWinner(decided[0]);
  return w ? { name: w.name, contest: decided[0] } : null;
}

// T for a contest (plan 21.3): the official total when it is usable,
// otherwise the sum of the candidates' votes when every candidate in the
// contest has usable votes. Never derived when any candidate's votes are
// missing. Returns {T, derived, secondary} or null.
export function contestTotal(contest) {
  const tv = contest && contest.total_votes;
  if (usable(tv) && isNum(tv.v) && tv.v > 0) return { T: tv.v, derived: false, secondary: tv.status === 'secondary' };
  const cands = (contest && contest.candidates) || [];
  if (!cands.length || !cands.every((k) => usable(k.votes) && isNum(k.votes.v))) return null;
  const T = cands.reduce((sum, k) => sum + k.votes.v, 0);
  if (T <= 0) return null;
  return { T, derived: true, secondary: cands.some((k) => k.votes.status === 'secondary') };
}

// Winner of one contest: the single flagged winner, otherwise the top
// vote-getter. Null when there is no flag and not every candidate has usable
// votes, because the top vote-getter is then unknown.
function knownContestWinner(contest) {
  const cands = contest.candidates || [];
  const flagged = cands.filter((c) => c.winner);
  if (flagged.length === 1) return flagged[0];
  if (!cands.every((k) => usable(k.votes))) return null;
  const r = ranked(contest);
  return r.length ? r[0] : null;
}

// Plan 21.4: contests that can never be the reference contest. Returns a
// reason code or null.
// - 'advancing_primary': a primary with no party that did not decide the
//   office (nonpartisan or top-two). It only advances candidates, so the gap
//   between first and second place decides nothing.
// - 'winner_lost': the eventual office winner did not win this contest.
export function excludedAsReference(contest, winnerName) {
  if (contest.type === 'primary' && !contest.party && !contest.decided_office) return 'advancing_primary';
  const w = knownContestWinner(contest);
  if (w && norm(w.name) !== norm(winnerName)) return 'winner_lost';
  return null;
}

function isContestedFor(contest, winnerName) {
  if (contest.uncontested) return false;
  const cands = contest.candidates || [];
  if (cands.length < 2) return false;
  return cands.some((c) => norm(c.name) === norm(winnerName));
}

// Ordered list of cycles eligible as reference: regular or special, never recall,
// most recent first (ties broken by latest contest date).
export function eligibleCycles(history) {
  return (history || [])
    .filter((h) => h && (h.kind === 'regular' || h.kind === 'special'))
    .slice()
    .sort((a, b) => {
      if (b.cycle !== a.cycle) return b.cycle - a.cycle;
      const da = Math.max(0, ...(a.contests || []).map((c) => Date.parse(dateOf(c)) || 0));
      const db = Math.max(0, ...(b.contests || []).map((c) => Date.parse(dateOf(c)) || 0));
      return db - da;
    });
}

// Pick the decisive contest of a cycle: smallest (W - R) / T among contests
// in which the final winner faced at least one opponent, leaving out the
// contests that excludedAsReference() rules out. A cycle whose only contested
// contests are ruled out counts as uncontested.
// Returns {contest, total, ...} | {uncontested: true, contest} | {missing: true}.
export function decisiveContest(cycle) {
  const fw = finalWinner(cycle);
  if (!fw) return { incomplete: true };
  const contested = (cycle.contests || []).filter((c) => isContestedFor(c, fw.name) && !excludedAsReference(c, fw.name));
  if (!contested.length) return { uncontested: true, contest: fw.contest, winnerName: fw.name };
  let best = null;
  let missing = false;
  for (const c of contested) {
    const r = ranked(c);
    const W = r[0] && r[0].votes;
    const R = r[1] && r[1].votes;
    const total = contestTotal(c);
    if (!usable(W) || !usable(R) || !total) { missing = true; continue; }
    const pct = (W.v - R.v) / total.T;
    if (!best || pct < best.pct) best = { contest: c, pct, winner: r[0], runnerUp: r[1], total };
  }
  if (missing) return { missing: true };
  return { ...best, winnerName: fw.name };
}

// --- 7.2 reference selection --------------------------------------------------

export function selectReference(history) {
  const cycles = eligibleCycles(history);
  if (!cycles.length) return { status: 'not_computed', reason: 'no_history' };
  const complete = cycles.map((c) => ({ cycle: c, pick: decisiveContest(c) })).filter((x) => !x.pick.incomplete);
  if (!complete.length) return { status: 'not_computed', reason: 'no_complete_cycle' };

  const first = complete[0];
  if (first.pick.missing) return { status: 'not_computed', reason: 'missing_votes', cycle: first.cycle.cycle };
  if (!first.pick.uncontested) return { status: 'ok', cycle: first.cycle, pick: first.pick, uncontestedCycle: null };

  // Most recent complete cycle was uncontested: look back up to three cycles.
  const unc = { cycle: first.cycle, contest: first.pick.contest };
  for (let i = 1; i < complete.length && i <= MAX_LOOKBACK; i++) {
    const x = complete[i];
    if (x.pick.uncontested) continue;
    if (x.pick.missing) return { status: 'uncontested_only', reason: 'missing_votes', uncontestedCycle: unc };
    return { status: 'ok', cycle: x.cycle, pick: x.pick, uncontestedCycle: unc };
  }
  return { status: 'uncontested_only', reason: 'no_contested_in_lookback', uncontestedCycle: unc };
}

// --- full computation ---------------------------------------------------------

// census: {asian_cvap, asian_cvap_moe, cvap_total}; primaryAccess: code or null.
export function computeVotes(history, census, primaryAccess) {
  const sel = selectReference(history);
  const A = census && isNum(census.asian_cvap) ? census.asian_cvap : null;
  const e = census && isNum(census.asian_cvap_moe) ? census.asian_cvap_moe : null;
  const CV = census && isNum(census.cvap_total) ? census.cvap_total : null;
  const out = { status: sel.status, reason: sel.reason || null, uncontested: null, reference: null, A, e, CV };

  if (sel.uncontestedCycle) {
    const c = sel.uncontestedCycle.contest;
    const tot = contestTotal(c);
    const T = tot ? tot.T : null;
    out.uncontested = {
      cycle: sel.uncontestedCycle.cycle.cycle,
      contest_id: c.contest_id, type: c.type, party: c.party || null,
      T, ratio: T && A !== null ? A / T : null,
      totalDerived: !!(tot && tot.derived),
      secondary: !!(tot && tot.secondary),
    };
  }
  if (sel.status !== 'ok') return out;

  const { contest: c, winner, runnerUp, total } = sel.pick;
  const W = winner.votes.v;
  const R = runnerUp.votes.v;
  const T = total.T;
  const B = usable(c.ballots_cast) ? c.ballots_cast.v : null;
  const M = margin(W, R);
  const add = nAdd(M);
  const sw = nSwitch(M);
  const isPrimary = c.type === 'primary';
  const majorityOutright = c.system === 'majority' && isPrimary && 2 * W > T && !!c.decided_office;
  const run = majorityOutright ? nRunoff(W, T) : null;
  const tau = turnout(T, CV);
  const secondary = total.secondary || [winner.votes, runnerUp.votes].some((sv) => sv.status === 'secondary');

  out.reference = {
    cycle: sel.cycle.cycle, cycle_kind: sel.cycle.kind,
    contest_id: c.contest_id, type: c.type, party: c.party || null, system: c.system || null,
    date: dateOf(c) || null, rcv: !!c.rcv_final_round,
    winnerName: winner.name, runnerUpName: runnerUp.name,
    W, R, T, B, M, marginPct: M / T, totalDerived: total.derived,
    n_add: add, n_switch: sw, n_runoff: run,
    shares: {
      n_add: shareRange(add, A, e),
      n_switch: shareRange(sw, A, e),
      n_runoff: run === null ? null : shareRange(run, A, e),
    },
    turnout: tau,
    rolloff: rolloff(T, B),
    scenarios: A !== null && tau !== null ? scenarios(add, A, tau) : [],
    closedPrimaryCaveat: (c.type === 'primary' || c.type === 'primary_runoff') && primaryAccess === 'closed',
    secondary,
  };
  return out;
}
