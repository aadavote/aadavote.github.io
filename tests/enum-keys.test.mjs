// Every enum code defined by the data schemas in docs/plan.md section 5
// must have an English ui.json key. The lists below mirror the plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers.mjs';

const ui = JSON.parse(readFileSync(join(ROOT, 'i18n', 'en', 'ui.json'), 'utf8'));

export const ENUMS = {
  // 5.2 jurisdictions.json
  office: ['district_attorney', 'states_attorney', 'commonwealths_attorney', 'prosecuting_attorney', 'county_attorney',
    'criminal_district_attorney', 'state_attorney', 'district_attorney_general', 'other',
    // plan-round3 2.3 city records
    'city_attorney', 'city_prosecutor'],
  unit: ['county', 'county_plus_cities', 'multi_county_district', 'consolidated_city_county', 'city'],
  inclusion: ['jurisdiction_share', 'place_share', 'city_prosecutor'],
  structure: ['single_county', 'city'],
  case_scope: ['felony_and_misdemeanor', 'misdemeanor_only'],
  // 5.1 sourced values and sources
  status: ['verified', 'secondary', 'unverified'],
  tier: ['official', 'secondary'],
  // 5.3 states.json and excluded.json
  election_system: ['partisan_primary_general', 'top_two_primary', 'nonpartisan_majority_primary', 'nonpartisan_general_only', 'other'],
  primary_access: ['closed', 'semi_closed', 'open', 'top_two', 'nonpartisan', 'not_applicable'],
  cycle_note: ['presidential_years', 'midterm_years', 'odd_years', 'mixed'],
  reason: ['appointed_by_governor', 'appointed_by_attorney_general', 'statewide_prosecution', 'appointed_other'],
  // 5.4 elections
  contest: ['primary', 'primary_runoff', 'general', 'general_runoff', 'special', 'recall'],
  kind: ['registration_deadline', 'registration_deadline_online', 'party_change_deadline', 'mail_ballot_request_deadline',
    'mail_ballots_sent', 'mail_ballot_return_deadline', 'early_voting_start', 'early_voting_end', 'election_day', 'candidate_filing_deadline'],
  note: ['postmarked_by', 'received_by', 'in_person_only', 'online_only', 'same_day_registration_available'],
  history_kind: ['regular', 'special', 'recall'],
  count_system: ['plurality', 'majority', 'rcv'],
  term_limit: ['none', 'two_terms', 'other'],
  how: ['elected'],
  // 5.5 voting
  'method.mail': ['all_mail', 'no_excuse', 'excuse_required', 'none'],
  'method.id_rule': ['no_id_most_voters', 'id_requested', 'photo_id_requested', 'photo_id_required', 'signature_match'],
  link: ['register', 'check_registration', 'polling_place_lookup', 'mail_ballot', 'early_voting', 'language_assistance', 'results'],
  vote: ['mail', 'early_in_person', 'election_day_in_person', 'drop_boxes', 'online_registration', 'same_day_registration', 'id_rule_code'],
  // 5.6 candidates
  list_status: ['none_yet', 'preliminary', 'official_filed', 'official_certified'],
  cand_status: ['incumbent_undeclared', 'declared', 'filed', 'qualified', 'withdrawn', 'disqualified'],
  party: ['DEM'],
  // 5.7 evidence and 8 rubric
  dimension: ['bail', 'diversion', 'low_level', 'enhancements', 'juvenile', 'death_penalty', 'police_accountability', 'hate_crimes'],
  evidence_type: ['A', 'B', 'C', 'D'],
  // 5.8 scores
  score_status: ['draft', 'reviewed'],
  confidence: ['high', 'medium', 'low'],
  // 10 page sections
  section: ['overview', 'dates', 'how_to_vote', 'calendar', 'votes', 'candidates', 'index', 'sources'],
  // 7.5 bands
  band: ['le5', '5to25', '25to100', 'gt100', 'na'],
  // 12.2 consent modes
  consent_mode: ['none', 'notice', 'opt-in'],
};

test('every schema enum code has an English ui.json key', () => {
  const missing = [];
  for (const [prefix, codes] of Object.entries(ENUMS)) {
    for (const c of codes) if (!(`${prefix}.${c}` in ui)) missing.push(`${prefix}.${c}`);
  }
  assert.deepEqual(missing, []);
});

test('no English string is empty', () => {
  for (const [k, v] of Object.entries(ui)) assert.ok(typeof v === 'string' && v.trim(), k);
});
