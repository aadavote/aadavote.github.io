// Read the data directory and run light sanity checks. Full validation is the
// job of scripts/validate_data.py; the build only refuses what it cannot render.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const JID_RE = /^[a-z]{2}-[a-z0-9-]{1,40}$/;
const SV_STATUS = new Set(['verified', 'secondary', 'unverified']);

export class DataError extends Error {}

// Last two path segments, for messages that must not reveal local paths.
function short(path) {
  return path.split(/[\\/]/).slice(-2).join('/');
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    throw new DataError(`cannot parse ${short(path)}: ${e.message}`);
  }
}

function readDir(dir) {
  if (!existsSync(dir)) return new Map();
  const out = new Map();
  for (const f of readdirSync(dir).sort()) {
    if (!f.endsWith('.json')) continue;
    out.set(f.slice(0, -5), readJson(join(dir, f)));
  }
  return out;
}

// Walk an object and report sourced values that break the SV rules.
function checkSv(obj, where, warn, path = '') {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) { obj.forEach((x, i) => checkSv(x, where, warn, `${path}[${i}]`)); return; }
  if ('status' in obj && 'v' in obj && 'src' in obj && typeof obj.status === 'string') {
    if (!SV_STATUS.has(obj.status)) warn(`${where}${path}: unknown status "${obj.status}"`);
    if ((obj.status === 'verified' || obj.status === 'secondary') && (obj.v === null || !obj.src || !obj.src.length)) {
      warn(`${where}${path}: ${obj.status} value needs v and src; shown as not yet verified`);
      obj.status = 'unverified';
      obj.v = null;
    }
    return;
  }
  for (const [k, v] of Object.entries(obj)) checkSv(v, where, warn, path ? `${path}.${k}` : k);
}

export function loadData(dataDir) {
  const warnings = [];
  const warn = (m) => warnings.push(m);
  const jPath = join(dataDir, 'jurisdictions.json');
  if (!existsSync(jPath)) throw new DataError(`missing ${short(jPath)}`);
  const jur = readJson(jPath);
  const statesFile = existsSync(join(dataDir, 'states.json')) ? readJson(join(dataDir, 'states.json')) : null;
  if (!statesFile) warn('data/states.json not found: state-level links will be missing');
  const excluded = existsSync(join(dataDir, 'excluded.json')) ? readJson(join(dataDir, 'excluded.json')) : null;
  if (!excluded) warn('data/excluded.json not found: the not-covered list will be empty');
  const rubric = existsSync(join(dataDir, 'rubric.json')) ? readJson(join(dataDir, 'rubric.json')) : null;
  if (!rubric) warn('data/rubric.json not found: the index rubric will show as pending');

  const list = [];
  const seen = new Set();
  for (const j of jur.jurisdictions || []) {
    if (!j || !JID_RE.test(j.id || '')) { warn(`jurisdictions.json: invalid id ${JSON.stringify(j && j.id)} skipped`); continue; }
    if (seen.has(j.id)) { warn(`jurisdictions.json: duplicate id ${j.id} skipped`); continue; }
    seen.add(j.id);
    checkSv(j, `jurisdictions.json ${j.id}: `, warn);
    list.push(j);
  }
  list.sort((a, b) => ((a.priority && a.priority.rank) ?? 1e9) - ((b.priority && b.priority.rank) ?? 1e9));

  const byId = (name) => {
    const m = readDir(join(dataDir, name));
    const out = new Map();
    for (const [file, obj] of m) {
      const id = obj && obj.jurisdiction_id;
      if (id !== file) { warn(`${name}/${file}.json: jurisdiction_id "${id}" does not match file name; skipped`); continue; }
      if (!seen.has(id)) { warn(`${name}/${file}.json: jurisdiction not in jurisdictions.json; skipped`); continue; }
      checkSv(obj, `${name}/${file}.json: `, warn);
      out.set(id, obj);
    }
    return out;
  };
  const elections = byId('elections');
  const voting = byId('voting');
  const candidates = byId('candidates');

  const byCandidate = (name) => {
    const m = readDir(join(dataDir, name));
    const out = new Map();
    for (const [file, obj] of m) {
      if (!obj || obj.candidate_id !== file) { warn(`${name}/${file}.json: candidate_id does not match file name; skipped`); continue; }
      out.set(file, obj);
    }
    return out;
  };
  const evidence = byCandidate('evidence');
  const scores = byCandidate('scores');

  if (statesFile) {
    for (const [code, st] of Object.entries(statesFile.states || {})) checkSv(st, `states.json ${code}: `, warn);
  }
  for (const j of list) {
    if (statesFile && !(statesFile.states || {})[j.state]) warn(`${j.id}: state ${j.state} not in states.json`);
  }

  // City prosecutor records (plan-round3 2.3) and the county-level record each
  // one belongs to. A city whose parent is missing is still built, without the
  // county summary and the county dates in its feed.
  const byIdMap = new Map(list.map((j) => [j.id, j]));
  const citiesByParent = new Map();
  for (const j of list) {
    if (j.unit_type !== 'city') continue;
    const parent = byIdMap.get(j.parent_id);
    if (!parent || parent.unit_type === 'city') { warn(`${j.id}: parent_id ${JSON.stringify(j.parent_id)} is not a county-level jurisdiction; county summary left out`); continue; }
    if (!citiesByParent.has(parent.id)) citiesByParent.set(parent.id, []);
    citiesByParent.get(parent.id).push(j);
  }

  return {
    acs: jur.acs || null,
    jurisdictions: list,
    states: (statesFile && statesFile.states) || {},
    excluded: (excluded && excluded.states) || [],
    // Plan 21.1: single jurisdictions whose prosecutor is appointed.
    excludedJurisdictions: (excluded && Array.isArray(excluded.jurisdictions) ? excluded.jurisdictions : [])
      .filter((x) => x && typeof x === 'object' && x.name_en),
    rubric,
    elections, voting, candidates, evidence, scores,
    byId: byIdMap, citiesByParent,
    warnings,
  };
}
