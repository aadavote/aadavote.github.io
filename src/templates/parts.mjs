// Shared template pieces: sourced values, source registry, small helpers.

import { readFileSync } from 'node:fs';
import { html, raw, join, esc } from '../../build/lib/render.mjs';

// ---- city prosecutor records (plan-round3 2.3 to 2.7) ---------------------------

export function isCity(j) {
  return !!j && j.unit_type === 'city';
}

// Office facts never fall back to the state table on a city page: data/states.json
// describes the county-level prosecutor (plan-round3 2.5).
export function factsState(j, st) {
  return isCity(j) ? null : st || null;
}

// Rubric dimensions that do not apply, keyed by case_scope. One definition,
// shared with scripts/update/scoring.py and the score-drafting step.
export const CASE_SCOPE = JSON.parse(readFileSync(new URL('../case-scope.json', import.meta.url), 'utf8'));

export function caseScopeOf(j) {
  return (j && j.case_scope) || CASE_SCOPE.default;
}

export function scopeNotApplicable(j) {
  return new Set(CASE_SCOPE.not_applicable[caseScopeOf(j)] || []);
}

// <bdi> around Latin names, numbers and URLs on RTL pages.
export function bdi(ctx, x) {
  return ctx.L.dir === 'rtl' ? html`<bdi>${x}</bdi>` : html`${x}`;
}

export function isUrl(s) {
  return typeof s === 'string' && /^https?:\/\/[^\s]+$/i.test(s);
}

// Per-page registry of cited sources. Source ids are namespaced by file
// ("el" elections, "vo" voting, "ca" candidates, "ju" jurisdictions,
// "st" states, "ev" evidence, "ex" excluded) because ids repeat across files.
export function sourceRegistry() {
  const order = [];
  const byKey = new Map();
  return {
    add(ns, sources, id) {
      const key = `${ns}-${id}`;
      if (byKey.has(key)) return byKey.get(key);
      const src = (sources || []).find((s) => s && s.id === id);
      if (!src) return null;
      const entry = { key, n: order.length + 1, src };
      order.push(entry);
      byKey.set(key, entry);
      return entry;
    },
    list() { return order; },
  };
}

// Superscript links to the sources section.
export function cite(ctx, ns, sources, ids) {
  const refs = (ids || []).map((id) => ctx.S.add(ns, sources, id)).filter(Boolean);
  if (!refs.length) return html``;
  return html`<sup class="cite">${join(refs.map((r) => html`<a href="#src-${r.key}" aria-label="${ctx.L.text('common.source_n', { n: r.n })}">[${ctx.fmt.int(r.n)}]</a>`), ' ')}</sup>`;
}

// The official place to check when a value is not verified.
export function officialLink(ctx) {
  const o = ctx.official;
  if (!o) return html``;
  return html` ${ctx.L.t('status.check_official', { link: html`<a href="${o.url}" data-link-kind="${o.kind}">${bdi(ctx, o.name)}</a>` })}`;
}

export function notVerified(ctx) {
  return html`<span class="unverified">${ctx.L.t('status.not_yet_verified')}</span>${officialLink(ctx)}`;
}

export function secondaryMark(ctx) {
  return html` <span class="mark-secondary">${ctx.L.t('status.secondary_mark')}</span>`;
}

// Render a sourced value. render(v) returns the display HTML for a non-null value.
export function sv(ctx, value, ns, sources, render) {
  if (!value || value.status === 'unverified' || value.v === null || value.v === undefined) return notVerified(ctx);
  const body = render ? render(value.v) : html`${value.v}`;
  return html`${body}${value.status === 'secondary' ? secondaryMark(ctx) : ''}${cite(ctx, ns, sources, value.src)}`;
}

export function svOk(value) {
  return !!value && value.v !== null && value.v !== undefined && (value.status === 'verified' || value.status === 'secondary');
}

// A sourced link: shows label linked to v.
export function svLink(ctx, value, ns, sources, label, kind) {
  return sv(ctx, value, ns, sources, (url) => isUrl(url)
    ? html`<a href="${url}" data-link-kind="${kind}">${label}</a>`
    : html`${label}`);
}

export function bool(ctx, v) {
  return ctx.L.t(v ? 'common.yes' : 'common.no');
}

// Translated enum code with a raw-code fallback for codes outside the schema.
export function code(ctx, prefix, value) {
  if (value === null || value === undefined) return ctx.L.t('status.unknown');
  const key = `${prefix}.${value}`;
  return ctx.L.has(key) ? ctx.L.t(key) : html`${value}`;
}

export function codeText(ctx, prefix, value) {
  const key = `${prefix}.${value}`;
  return ctx.L.has(key) ? ctx.L.text(key) : String(value ?? '');
}

export function officeTitle(ctx, j, st) {
  const codeV = j.office_title_code || (st && st.office_title_code) || 'district_attorney';
  if (codeV === 'other' && j.office_title_en) return html`${bdi(ctx, j.office_title_en)}`;
  return ctx.L.t(`office.${codeV}`);
}

export function officeTitleText(ctx, j, st) {
  const codeV = j.office_title_code || (st && st.office_title_code) || 'district_attorney';
  if (codeV === 'other' && j.office_title_en) return j.office_title_en;
  return ctx.L.text(`office.${codeV}`);
}

export function jurName(j) {
  return j.display_name_en || j.name_en || j.id;
}

// Party labels. Data files carry a party code (DEM), an English party name
// (Democratic) or a fusion list of ballot lines ("Democratic / Working
// Families"). Each part is mapped to a code and translated; a ballot line
// with no code (for example "Public Safety") is shown as written.
const PARTY_ALIASES = {
  democratic: 'DEM', democrat: 'DEM', republican: 'REP', libertarian: 'LIB', green: 'GRN',
  independent: 'IND', 'no party preference': 'NPP', 'working families': 'WFP', conservative: 'CON',
};

function partyParts(value) {
  return String(value).split('/').map((p) => p.trim()).filter(Boolean)
    .map((p) => PARTY_ALIASES[p.toLowerCase()] || p);
}

export function partyLabel(ctx, value) {
  if (value === null || value === undefined) return ctx.L.t('status.unknown');
  return join(partyParts(value).map((p) => (ctx.L.has(`party.${p}`) ? ctx.L.t(`party.${p}`) : bdi(ctx, p))), ' / ');
}

export function partyText(ctx, value) {
  return partyParts(value).map((p) => (ctx.L.has(`party.${p}`) ? ctx.L.text(`party.${p}`) : p)).join(' / ');
}

export function contestLabel(ctx, c) {
  const base = codeText(ctx, 'contest', c.type);
  const party = c.party ? partyText(ctx, c.party) : null;
  return party ? ctx.L.text('contest.with_party', { contest: base, party }) : base;
}

export function dataPending(ctx) {
  return html`<p class="pending">${ctx.L.t('status.data_pending')}</p>`;
}

// Coverage level of a jurisdiction (plan-round2 4.1): 'full', 'basic' or 'pending'.
export const COVERAGE_LEVELS = ['full', 'basic', 'pending'];
export function coverageOf(el) {
  if (!el) return 'pending';
  return el.coverage === 'basic' ? 'basic' : 'full';
}

// Shown in the candidates and index sections of a basic page without candidates.
export function notResearched(ctx) {
  return html`<p class="pending">${ctx.L.t('cand.not_researched')}</p>`;
}

// Next election year of an elections file for tables: the year, "expected in
// <year>, not yet verified", or "not yet verified".
export function nextCycleText(ctx, el) {
  const { L, fmt } = ctx;
  const cy = el && el.next_election && el.next_election.cycle;
  if (!cy || cy.v === null || cy.v === undefined) return L.t('status.not_yet_verified');
  if (cy.status === 'unverified') return L.t('status.expected_year', { year: bdi(ctx, fmt.year(cy.v)) });
  return html`${bdi(ctx, fmt.year(cy.v))}${cy.status === 'secondary' ? html` <span class="mark-secondary">${L.t('status.secondary_mark')}</span>` : ''}`;
}

// Election year of a candidates file, or "not yet verified" when it is null.
export function cycleYear(ctx, year) {
  return Number.isInteger(year) ? bdi(ctx, ctx.fmt.year(year)) : ctx.L.t('status.not_yet_verified');
}

export { html, raw, join, esc };

// Fallback English names for USPS state codes, used when states.json has no
// entry (for example the excluded states, which do not elect prosecutors).
export const STATE_NAMES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

export function stateName(data, code) {
  return (data.states[code] && data.states[code].name_en) || STATE_NAMES[code] || code;
}
