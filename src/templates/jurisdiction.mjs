// Jurisdiction page: the eight fixed sections of plan section 10.

import {
  html, join, bdi, cite, sv, svOk, svLink, bool, code, codeText, notVerified, secondaryMark,
  officeTitle, officeTitleText, jurName, contestLabel, partyLabel, dataPending, isUrl, coverageOf, notResearched, cycleYear,
  isCity, factsState, caseScopeOf, nextCycleText,
} from './parts.mjs';
import { reportLinks } from './layout.mjs';
import { computeVotes } from '../../build/lib/votes.mjs';
import { isIsoDate } from '../../build/lib/format.mjs';
import { indexSection, sortCandidates } from './index-section.mjs';

export const SECTIONS = ['overview', 'dates', 'how_to_vote', 'calendar', 'votes', 'candidates', 'index', 'sources'];

export function cycleNoteFits(noteCode, el) {
  const cy = el && el.next_election && el.next_election.cycle;
  const year = cy && Number.isInteger(cy.v) ? cy.v : null;
  if (year === null) return true;
  if (noteCode === 'presidential_years') return year % 4 === 0;
  if (noteCode === 'midterm_years') return year % 4 === 2;
  if (noteCode === 'odd_years') return year % 2 === 1;
  return true;
}

function section(ctx, id, body) {
  return html`<section id="${id}" class="jur-section" aria-labelledby="h-${id}">
<h2 id="h-${id}">${ctx.L.t(`section.${id}`)}</h2>
${body}
</section>`;
}

function row(label, value) {
  return html`<tr><th scope="row">${label}</th><td>${value}</td></tr>`;
}

// Codes an election office may use in official_languages for each site
// language (plan-round2 3.4). Other languages match on the primary subtag.
export const OFFICIAL_LANGUAGE_ALIASES = {
  fil: ['fil', 'tl'],
  hmn: ['hmn', 'mww', 'hnj'],
  'zh-hans': ['zh'],
  'zh-hant': ['zh'],
};

export function officialLanguageMatches(siteCode, officialCodes) {
  const want = OFFICIAL_LANGUAGE_ALIASES[siteCode] || [String(siteCode).split('-')[0]];
  return (officialCodes || []).some((c) => want.includes(String(c).toLowerCase().split('-')[0]) || want.includes(String(c).toLowerCase()));
}

// Primary access: elections file first, then the state file. Pass
// factsState(j, st) so a city never takes the state's value.
export function primaryAccessOf(el, st) {
  const a = el && el.office && el.office.primary_access;
  if (svOk(a)) return a.v;
  const b = st && st.primary_access;
  return svOk(b) ? b.v : null;
}

function findContest(el, id) {
  for (const h of (el && el.history) || []) for (const c of h.contests || []) if (c.contest_id === id) return c;
  return null;
}

// Who holds the office on `today` (plan-round3 3.2). A winner recorded in
// incumbent_elect is shown as the officeholder once today (UTC) is on or after
// a verified takes_office date, before the data file itself is updated;
// until then the page shows one line about the winner.
//   incumbent: {name, since, how} sourced values to show, or null
//   elect: {name, takesOffice, electionDate, contest} for the line, or null
export function officeholderView(el, today) {
  const inc = (el && el.incumbent) || null;
  const ie = el && el.incumbent_elect;
  if (!ie || typeof ie !== 'object') return { incumbent: inc, elect: null, promoted: false };
  const name = ie.name;
  const named = !!name && name.status === 'verified' && typeof name.v === 'string' && name.v.trim() !== '';
  const to = ie.takes_office;
  const start = to && to.status === 'verified' && isIsoDate(to.v) ? to.v : null;
  if (!named) return { incumbent: inc, elect: null, promoted: false };
  if (start && typeof today === 'string' && today >= start) {
    return {
      incumbent: { name, since: to, how: { v: 'elected', src: name.src || [], status: 'verified' } },
      elect: null,
      promoted: true,
    };
  }
  const contest = findContest(el, ie.contest_id);
  const electionDate = contest && contest.date && contest.date.status === 'verified' && isIsoDate(contest.date.v) ? contest.date.v : null;
  if (!electionDate) return { incumbent: inc, elect: null, promoted: false };
  return { incumbent: inc, elect: { name, takesOffice: start ? to : null, electionDate, contest }, promoted: false };
}

function officeholderRows(ctx, el, facts) {
  const { L, fmt } = ctx;
  const view = officeholderView(el, ctx.today);
  const inc = view.incumbent;
  if (inc) {
    facts.push(row(L.t('jur.incumbent.name'), sv(ctx, inc.name, 'el', el.sources, (v) => bdi(ctx, v))));
    if (inc.since) facts.push(row(L.t('jur.incumbent.since'), sv(ctx, inc.since, 'el', el.sources, (v) => bdi(ctx, fmt.date(v)))));
    if (inc.how) facts.push(row(L.t('jur.incumbent.how'), sv(ctx, inc.how, 'el', el.sources, (v) => code(ctx, 'how', v))));
  }
  const e = view.elect;
  if (e) {
    const params = { name: bdi(ctx, e.name.v), election_date: bdi(ctx, fmt.date(e.electionDate)) };
    const ids = [...(e.name.src || []), ...((e.takesOffice && e.takesOffice.src) || [])];
    const line = e.takesOffice
      ? L.t('jur.incumbent_elect.line', { ...params, date: bdi(ctx, fmt.date(e.takesOffice.v)) })
      : L.t('jur.incumbent_elect.line_no_date', params);
    facts.push(html`<tr class="incumbent-elect"><th scope="row">${L.t('jur.incumbent_elect.label')}</th><td>${line}${cite(ctx, 'el', el.sources, [...new Set(ids)])}</td></tr>`);
  }
}

// ---- city and county blocks (plan-round3 2.5) ------------------------------------

// Next election of the county office: the first verified contest date from
// today on, otherwise the election year.
function countyNext(ctx, pel) {
  const { L, fmt } = ctx;
  if (!pel) return L.t('status.not_yet_verified');
  const dated = (((pel.next_election || {}).contests) || [])
    .filter((c) => c && c.date && c.date.status === 'verified' && isIsoDate(c.date.v) && c.date.v >= ctx.today)
    .sort((a, b) => a.date.v.localeCompare(b.date.v));
  if (dated.length) {
    const c = dated[0];
    return html`${bdi(ctx, fmt.date(c.date.v))}${cite(ctx, 'pe', pel.sources, c.date.src)}<br><span class="note">${contestLabel(ctx, c)}</span>`;
  }
  return nextCycleText(ctx, pel);
}

function cityBlocks(ctx) {
  const { j, st, L } = ctx;
  const parent = ctx.parent;
  if (!parent) return '';
  const pj = parent.j;
  const countyOffice = officeTitle(ctx, pj, parent.st);
  const county = bdi(ctx, jurName(pj));
  const cityName = bdi(ctx, j.name_en || jurName(j));
  const view = parent.el ? officeholderView(parent.el, ctx.today) : { incumbent: null };
  const pinc = view.incumbent;
  const rows = [
    row(L.t('jur.overview.office'), countyOffice),
    row(L.t('jur.incumbent.name'), pinc ? sv(ctx, pinc.name, 'pe', parent.el.sources, (v) => bdi(ctx, v)) : notVerified(ctx)),
    row(L.t('jur.city.county_next', { county_office: countyOffice }), countyNext(ctx, parent.el)),
    row(L.t('places.col.data'), L.t(`places.status.${coverageOf(parent.el)}`)),
  ];
  return html`<p class="scope-note">${L.t('jur.city.scope_note', { office: officeTitle(ctx, j, st), city: cityName, county_office: countyOffice, county })}</p>
<div class="county-race">
<h3>${L.t('jur.city.county_heading')}</h3>
<p>${L.t('jur.city.county_intro', { city: cityName, county_office: countyOffice, county })}</p>
<table class="facts"><caption class="visually-hidden">${L.t('jur.city.county_heading')}</caption><tbody>${rows}</tbody></table>
<p><a href="${ctx.link(`j/${pj.id}/`)}">${L.t('jur.city.county_link', { county })}</a></p>
</div>`;
}

function countyCitiesBlock(ctx) {
  const { j, st, L, data } = ctx;
  const cities = (data.citiesByParent && data.citiesByParent.get(j.id)) || [];
  if (!cities.length) return '';
  return html`<div class="county-cities">
<h3>${L.t('jur.county.cities_heading')}</h3>
<p>${L.t('jur.county.cities_intro', { office: officeTitle(ctx, j, st) })}</p>
<ul class="links">${cities.map((c) => html`<li><a href="${ctx.link(`j/${c.id}/`)}">${bdi(ctx, jurName(c))}</a> (${officeTitle(ctx, c, null)})</li>`)}</ul>
</div>`;
}

// ---- overview ----------------------------------------------------------------

function overview(ctx) {
  const { j, st, el, L, fmt } = ctx;
  const city = isCity(j);
  const ost = factsState(j, st);
  const c = j.census || {};
  const n = (x) => bdi(ctx, fmt.int(x));
  const p = (x) => bdi(ctx, fmt.pct(x));
  const facts = [
    row(L.t('jur.overview.office'), officeTitle(ctx, j, st)),
    row(L.t('jur.overview.state'), bdi(ctx, (st && st.name_en) || j.state)),
    row(L.t('jur.overview.unit'), code(ctx, 'unit', j.unit_type)),
  ];
  if (j.district_name_en) facts.push(row(L.t('jur.overview.district'), bdi(ctx, j.district_name_en)));
  if ((j.counties || []).length) {
    facts.push(row(L.t('jur.overview.counties'), join((j.counties || []).map((k) => bdi(ctx, k.name_en)), ', ')));
  }
  if (j.structure) facts.push(row(L.t('jur.overview.structure'), sv(ctx, j.structure, 'ju', j.sources, (v) => code(ctx, 'structure', v))));
  facts.push(row(L.t('jur.overview.inclusion'), code(ctx, 'inclusion', j.inclusion && j.inclusion.rule)));
  if (city || j.case_scope) facts.push(row(L.t('jur.overview.case_scope'), code(ctx, 'case_scope', caseScopeOf(j))));

  // Office facts: the elections file overrides the state file. City pages use
  // only their own elections file (plan-round3 2.5).
  const office = (el && el.office) || {};
  const fact = (key, label, render) => {
    const v = svOk(office[key]) ? [office[key], 'el', el.sources] : ost && ost[key] ? [ost[key], 'st', ost.sources] : [office[key], 'el', el && el.sources];
    facts.push(row(label, sv(ctx, v[0], v[1], v[2], render)));
  };
  fact('term_years', L.t('jur.office.term_years'), (v) => L.tp('jur.office.years', v, { n: bdi(ctx, fmt.int(v)) }));
  fact('partisan', L.t('jur.office.partisan'), (v) => bool(ctx, v));
  fact('election_system', L.t('jur.office.election_system'), (v) => code(ctx, 'election_system', v));
  fact('primary_access', L.t('jur.office.primary_access'), (v) => code(ctx, 'primary_access', v));
  if (office.term_limit_code) facts.push(row(L.t('jur.office.term_limit'), sv(ctx, office.term_limit_code, 'el', el.sources, (v) => code(ctx, 'term_limit', v))));
  // The cycle note is a state-level default. It is left out when this
  // jurisdiction's own next election year contradicts it (for example a
  // charter county on a different cycle), and on city pages.
  if (ost && ost.cycle_note_code && cycleNoteFits(ost.cycle_note_code, el)) facts.push(row(L.t('jur.office.cycle_note'), code(ctx, 'cycle_note', ost.cycle_note_code)));

  if (el) officeholderRows(ctx, el, facts);

  const census = [
    row(L.t('census.total_pop'), n(c.total_pop)),
    row(L.t('census.asian_alone'), html`${n(c.asian_alone)} (${p(c.asian_alone_share)})`),
    row(L.t('census.asian_aoic'), html`${n(c.asian_aoic)} (${p(c.asian_aoic_share)})`),
    row(L.t('census.cvap_total'), n(c.cvap_total)),
    row(L.t('census.asian_cvap'), html`${n(c.asian_cvap)} ${L.t('census.moe', { moe: n(c.asian_cvap_moe) })} (${p(c.asian_cvap_share)})`),
  ];
  const acs = ctx.data.acs;
  const places = j.places || [];
  // A city page has no list of places inside it; it shows the county race instead.
  const placesBlock = city ? '' : html`<h3>${L.t('jur.places.heading')}</h3>
${places.length ? html`<div class="table-wrap"><table>
<thead><tr><th scope="col">${L.t('jur.places.col.place')}</th><th scope="col">${L.t('jur.places.col.pop')}</th><th scope="col">${L.t('jur.places.col.share')}</th></tr></thead>
<tbody>${places.map((pl) => html`<tr><th scope="row">${bdi(ctx, pl.name_en)}</th><td>${n(pl.pop_in_jurisdiction)}</td><td>${p(pl.asian_alone_share)}</td></tr>`)}</tbody>
</table></div>` : html`<p>${L.t('jur.places.none')}</p>`}`;
  return section(ctx, 'overview', html`
<table class="facts"><caption>${L.t('jur.overview.facts_caption')}</caption><tbody>${facts}</tbody></table>
${join([city ? cityBlocks(ctx) : countyCitiesBlock(ctx), placesBlock].filter((x) => x).map((x) => html`${x}
`), '')}<h3>${L.t('census.heading')}</h3>
<table class="facts"><caption class="visually-hidden">${L.t('census.heading')}</caption><tbody>${census}</tbody></table>
<p class="note">${L.t('census.note', { period: bdi(ctx, (acs && acs.period) || ''), tables: bdi(ctx, ((acs && acs.tables) || []).join(', ')) })}${acs && acs.source_url ? html` <a href="${acs.source_url}" data-link-kind="source">${L.t('census.source_link')}</a>` : ''}</p>`);
}

// ---- dates -------------------------------------------------------------------

function cycleLine(ctx) {
  const { el, L, fmt } = ctx;
  const cy = el.next_election && el.next_election.cycle;
  let value;
  if (cy && cy.status === 'unverified' && cy.v) value = html`<span class="unverified">${L.t('status.expected_year', { year: bdi(ctx, fmt.year(cy.v)) })}</span>`;
  else value = sv(ctx, cy, 'el', el.sources, (v) => bdi(ctx, fmt.year(v)));
  return html`<p class="next-cycle"><strong>${L.t('dates.next_cycle')}</strong> ${value}</p>`;
}

function dates(ctx) {
  const { el, L, fmt } = ctx;
  if (!el) return section(ctx, 'dates', dataPending(ctx));
  const ne = el.next_election || {};
  const contests = ne.contests || [];
  const keyDates = ne.key_dates || [];
  const dateSv = (d) => sv(ctx, d, 'el', el.sources, (v) => bdi(ctx, fmt.dateWeekday(v)));
  const byContest = new Map(contests.map((c) => [c.contest_id, c]));
  const groups = new Map();
  for (const k of keyDates) {
    if (!groups.has(k.contest_id)) groups.set(k.contest_id, []);
    groups.get(k.contest_id).push(k);
  }
  return section(ctx, 'dates', html`
${cycleLine(ctx)}
${contests.length ? html`<div class="table-wrap"><table>
<caption>${L.t('dates.contests_caption')}</caption>
<thead><tr><th scope="col">${L.t('dates.col.contest')}</th><th scope="col">${L.t('dates.col.date')}</th></tr></thead>
<tbody>${contests.map((c) => html`<tr><th scope="row">${contestLabel(ctx, c)}${c.conditional ? html`<br><span class="note">${L.t('dates.conditional')}</span>` : ''}</th><td>${dateSv(c.date)}</td></tr>`)}</tbody>
</table></div>` : html`<p>${L.t('dates.no_contests')}</p>`}
${keyDates.length ? [...groups.entries()].map(([cid, list]) => html`<div class="table-wrap"><table>
<caption>${L.t('dates.key_caption', { contest: byContest.has(cid) ? contestLabel(ctx, byContest.get(cid)) : cid })}</caption>
<thead><tr><th scope="col">${L.t('dates.col.event')}</th><th scope="col">${L.t('dates.col.date')}</th><th scope="col">${L.t('dates.col.details')}</th></tr></thead>
<tbody>${list.map((k) => html`<tr><th scope="row">${code(ctx, 'kind', k.kind)}</th><td>${dateSv(k.date)}</td><td>${join([
    k.time_local && svOk(k.date) ? L.t('dates.time_local', { time: bdi(ctx, fmt.time(k.time_local)) }) : '',
    k.note_code ? code(ctx, 'note', k.note_code) : '',
  ].filter(Boolean), html`<br>`)}</td></tr>`)}</tbody>
</table></div>`) : html`<p>${L.t('dates.no_key_dates')}</p>`}
<p class="note">${L.t('dates.official_note')}</p>`);
}

// ---- how to vote ---------------------------------------------------------------

const LINK_KIND = {
  register: 'register', check_registration: 'check_registration', polling_place_lookup: 'polling_place',
  mail_ballot: 'mail_ballot', early_voting: 'early_voting', language_assistance: 'language_assistance', results: 'results',
};

function stateLinks(ctx) {
  const { st, L } = ctx;
  if (!st) return html`<p>${L.t('vote.state_none')}</p>`;
  const links = st.links || {};
  const items = Object.keys(links).filter((k) => LINK_KIND[k]).map((k) =>
    svOk(links[k])
      ? html`<li>${svLink(ctx, links[k], 'st', st.sources, L.t(`link.${k}`), LINK_KIND[k])}</li>`
      : html`<li><span class="link-label">${L.t(`link.${k}`)}:</span> ${svLink(ctx, links[k], 'st', st.sources, '', LINK_KIND[k])}</li>`);
  const office = st.state_election_office;
  if (office) items.unshift(html`<li>${svLink(ctx, office.url, 'st', st.sources, bdi(ctx, office.name_en), 'state_office')}</li>`);
  return html`<h3>${L.t('vote.state_heading', { state: bdi(ctx, st.name_en) })}</h3><ul class="links">${items}</ul>`;
}

function howToVote(ctx) {
  const { vo, L, fmt } = ctx;
  if (!vo) return section(ctx, 'how_to_vote', html`${dataPending(ctx)}${stateLinks(ctx)}`);
  const m = vo.methods || {};
  const ns = 'vo';
  const s = vo.sources;
  const methods = [
    ['mail', (v) => code(ctx, 'method.mail', v)],
    ['early_in_person', (v) => bool(ctx, v)],
    ['election_day_in_person', (v) => bool(ctx, v)],
    ['drop_boxes', (v) => bool(ctx, v)],
    ['online_registration', (v) => bool(ctx, v)],
    ['same_day_registration', (v) => bool(ctx, v)],
    ['id_rule_code', (v) => code(ctx, 'method.id_rule', v)],
  ].filter(([k]) => k in m).map(([k, r]) => row(L.t(`vote.${k}`), sv(ctx, m[k], ns, s, r)));
  const links = vo.links || {};
  const office = vo.election_office || {};
  const langs = vo.official_languages;
  const langList = svOk(langs) && Array.isArray(langs.v) ? langs.v : null;
  const mine = langList && !L.isEn && officialLanguageMatches(L.code, langList);
  return section(ctx, 'how_to_vote', html`
<h3>${L.t('vote.office_heading')}</h3>
<p>${svLink(ctx, office.url, ns, s, bdi(ctx, office.name_en || ''), 'election_office')}${office.phone ? html`<br>${L.t('vote.phone')} ${sv(ctx, office.phone, ns, s, (v) => html`<a href="tel:${String(v).replace(/[^+0-9]/g, '')}">${bdi(ctx, v)}</a>`)}` : ''}</p>
${methods.length ? html`<table class="facts"><caption>${L.t('vote.methods_heading')}</caption><tbody>${methods}</tbody></table>` : ''}
<h3>${L.t('vote.links_heading')}</h3>
<ul class="links">${Object.keys(LINK_KIND).filter((k) => k in links).map((k) => html`<li><span class="link-label">${L.t(`link.${k}`)}:</span> ${svLink(ctx, links[k], ns, s, L.t('vote.open_link'), LINK_KIND[k])}</li>`)}</ul>
<h3>${L.t('vote.languages_heading')}</h3>
${langList ? html`${mine ? html`<p class="highlight">${L.t('vote.languages_yours', { language: fmt.language(L.bcp47) })}</p>` : ''}
<p>${L.t('vote.languages_text')} ${join(langList.map((c) => bdi(ctx, fmt.language(c))), ', ')}${langs.status === 'secondary' ? secondaryMark(ctx) : ''}${cite(ctx, ns, s, langs.src)}</p>` : html`<p>${notVerified(ctx)}</p>`}
${stateLinks(ctx)}`);
}

// ---- calendar ------------------------------------------------------------------

function calendar(ctx) {
  const { L, j } = ctx;
  const href = `${ctx.root}cal/${L.code}/${j.id}.ics`;
  const name = ctx.calName;
  const parent = ctx.parent;
  return section(ctx, 'calendar', html`
<p>${L.t('cal.intro')}</p>
${parent ? html`<p>${L.t('cal.city_intro', { county_office: officeTitle(ctx, parent.j, parent.st), county: bdi(ctx, jurName(parent.j)) })}</p>
` : ''}${ctx.verifiedCount ? '' : html`<p class="note">${L.t('cal.no_dates')}</p>`}
<div class="cal-buttons" data-ics="${href}" data-cal-name="${name}">
<a class="button" href="${href}" download="${j.id}.ics" data-cal-action="download">${L.t('cal.download')}</a>
<a class="button" hidden data-cal-action="apple" href="${href}">${L.t('cal.apple')}</a>
<a class="button" hidden data-cal-action="google" href="${href}">${L.t('cal.google')}</a>
<a class="button" hidden data-cal-action="outlook" href="${href}">${L.t('cal.outlook')}</a>
</div>
<p class="note">${L.t('cal.refresh_note')}</p>
<p class="note">${L.t('cal.snapshot_note')}</p>`);
}

// ---- votes ---------------------------------------------------------------------

function votes(ctx) {
  const { el, j, L, fmt } = ctx;
  if (!el) return section(ctx, 'votes', dataPending(ctx));
  const r = ctx.votes;
  const n = (x) => bdi(ctx, fmt.int(x));
  const p = (x) => bdi(ctx, fmt.pct(x));
  const parts = [];
  // Census figures on a city page are for the city (plan-round3 2.5).
  if (isCity(j)) parts.push(html`<p class="note">${L.t('votes.city_note')}</p>`);
  const shareCells = (sh) => sh ? html`<td>${p(sh.s)}</td><td>${sh.hi === null ? L.t('votes.range_open', { lo: p(sh.lo) }) : L.t('votes.range', { lo: p(sh.lo), hi: p(sh.hi) })}</td>` : html`<td>–</td><td>–</td>`;

  if (r.uncontested) {
    const u = r.uncontested;
    parts.push(html`<p>${L.t('votes.uncontested', { year: bdi(ctx, fmt.year(u.cycle)), contest: contestLabel(ctx, u) })} ${u.T !== null ? L.t('votes.uncontested_total', { total: n(u.T) }) : ''} ${u.ratio !== null ? L.t('votes.uncontested_ratio', { ratio: bdi(ctx, fmt.dec1(u.ratio)) }) : ''}${u.secondary ? secondaryMark(ctx) : ''}</p>`);
    if (u.T !== null && u.totalDerived) parts.push(totalDerivedNote(ctx));
  }
  if (r.status === 'not_computed' || (r.status === 'uncontested_only' && r.reason)) {
    parts.push(html`<p>${L.t(`votes.reason.${r.reason || 'no_history'}`)}</p>`);
  }
  if (r.reference) {
    const f = r.reference;
    const label = contestLabel(ctx, f);
    if (r.uncontested) parts.push(html`<p>${L.t('votes.lookback', { year: bdi(ctx, fmt.year(f.cycle)) })}</p>`);
    const lead = [L.t('votes.lead', { contest: label, year: bdi(ctx, fmt.year(f.cycle)), margin: n(f.M) })];
    const sh = f.shares.n_add;
    if (sh) {
      lead.push(sh.hi === null
        ? L.t('votes.lead_share_open', { n_add: n(f.n_add), share: p(sh.s), lo: p(sh.lo) })
        : L.t('votes.lead_share', { n_add: n(f.n_add), share: p(sh.s), lo: p(sh.lo), hi: p(sh.hi) }));
    } else {
      lead.push(L.t('votes.lead_no_census', { n_add: n(f.n_add) }));
    }
    parts.push(html`<p class="lead">${join(lead, ' ')}${f.secondary ? secondaryMark(ctx) : ''}</p>`);
    const rows = [
      html`<tr><th scope="row">${L.t('votes.row.margin')}</th><td>${n(f.M)}</td><td colspan="2">${L.t('votes.margin_pct', { pct: p(f.marginPct), total: n(f.T) })}</td></tr>`,
      html`<tr><th scope="row">${L.t('votes.row.n_add')}</th><td>${n(f.n_add)}</td>${shareCells(f.shares.n_add)}</tr>`,
      html`<tr><th scope="row">${L.t('votes.row.n_switch')}</th><td>${n(f.n_switch)}</td>${shareCells(f.shares.n_switch)}</tr>`,
    ];
    if (f.n_runoff !== null) rows.push(html`<tr><th scope="row">${L.t('votes.row.n_runoff')}</th><td>${n(f.n_runoff)}</td>${shareCells(f.shares.n_runoff)}</tr>`);
    const extra = [];
    if (f.turnout !== null) extra.push(row(L.t('votes.row.turnout'), p(f.turnout)));
    if (f.rolloff !== null) extra.push(row(L.t('votes.row.rolloff'), p(f.rolloff)));
    parts.push(html`<div class="table-wrap"><table>
<caption>${L.t('votes.table_caption', { contest: label, year: bdi(ctx, fmt.year(f.cycle)) })}</caption>
<thead><tr><th scope="col">${L.t('votes.col.measure')}</th><th scope="col">${L.t('votes.col.votes')}</th><th scope="col">${L.t('votes.col.share')}</th><th scope="col">${L.t('votes.col.range')}</th></tr></thead>
<tbody>${rows}</tbody></table></div>
${f.totalDerived ? totalDerivedNote(ctx) : ''}
${extra.length ? html`<table class="facts"><tbody>${extra}</tbody></table>` : ''}
<dl class="defs">
<dt>${L.t('votes.row.n_add')}</dt><dd>${L.t('votes.def.n_add')}</dd>
<dt>${L.t('votes.row.n_switch')}</dt><dd>${L.t('votes.def.n_switch')}</dd>
${f.n_runoff !== null ? html`<dt>${L.t('votes.row.n_runoff')}</dt><dd>${L.t('votes.def.n_runoff')}</dd>` : ''}
${f.rolloff !== null ? html`<dt>${L.t('votes.row.rolloff')}</dt><dd>${L.t('votes.def.rolloff')}</dd>` : ''}
</dl>`);
    if (f.scenarios.length) {
      parts.push(html`<h3>${L.t('votes.scenarios_heading')}</h3>
<p>${L.t('votes.scenarios_intro', { turnout: p(f.turnout) })}</p>
<div class="table-wrap"><table>
<caption>${L.t('votes.scenarios_caption')}</caption>
<thead><tr><th scope="col">${L.t('votes.scen.col.assumption')}</th><th scope="col">${L.t('votes.scen.col.participation')}</th><th scope="col">${L.t('votes.scen.col.unvoted')}</th><th scope="col">${L.t('votes.scen.col.share')}</th></tr></thead>
<tbody>${f.scenarios.map((s) => html`<tr><th scope="row">${L.t('votes.scen.rho', { rho: bdi(ctx, fmt.dec1(s.rho)) })}</th><td>${p(s.participation)}</td><td>${n(Math.round(s.U))}</td><td>${s.share === null ? '–' : p(s.share)}</td></tr>`)}</tbody>
</table></div>`);
    }
    // Results of the reference contest.
    const contest = findContest(el, f.contest_id);
    if (contest) parts.push(resultsTable(ctx, contest, label, f));
    const caveats = [];
    if (f.closedPrimaryCaveat) caveats.push(L.t('votes.caveat.closed'));
    if (f.rcv) caveats.push(L.t('votes.caveat.rcv'));
    caveats.push(L.t('votes.caveat.cvap_period'), L.t('votes.caveat.alone'), L.t('votes.caveat.no_prediction'));
    parts.push(html`<h3>${L.t('votes.limits_heading')}</h3><ul>${caveats.map((c) => html`<li>${c}</li>`)}</ul>`);
  }
  parts.push(html`<p><a href="${ctx.link('methodology/')}">${L.t('votes.method_link')}</a></p>`);
  return section(ctx, 'votes', join(parts, '\n'));
}

// Shown wherever T is the sum of the candidates' votes (plan 21.3).
function totalDerivedNote(ctx) {
  return html`<p class="note total-derived">${ctx.L.t('votes.note.total_derived')}</p>`;
}

function resultsTable(ctx, c, label, f) {
  const { L, fmt, el } = ctx;
  const cands = (c.candidates || []).slice().sort((a, b) => ((b.votes && b.votes.v) || 0) - ((a.votes && a.votes.v) || 0));
  return html`<div class="table-wrap"><table>
<caption>${L.t(c.rcv_final_round ? 'votes.results_caption_rcv' : 'votes.results_caption', { contest: label, year: bdi(ctx, fmt.year(f.cycle)) })}</caption>
<thead><tr><th scope="col">${L.t('votes.col.candidate')}</th><th scope="col">${L.t('votes.col.votes')}</th><th scope="col">${L.t('votes.col.share_total')}</th></tr></thead>
<tbody>${cands.map((k) => html`<tr><th scope="row">${bdi(ctx, k.name)}${k.party ? html` (${partyLabel(ctx, k.party)})` : ''}${k.winner ? html` <span class="tag">${L.t('votes.winner')}</span>` : ''}</th><td>${sv(ctx, k.votes, 'el', el.sources, (v) => bdi(ctx, fmt.int(v)))}</td><td>${k.votes && typeof k.votes.v === 'number' && f.T ? bdi(ctx, fmt.pct(k.votes.v / f.T)) : '–'}</td></tr>`)}</tbody>
</table></div>`;
}

// ---- candidates ------------------------------------------------------------------

// 'none_yet' is shown as written whatever its status (plan 21.2): it may be
// unverified with no source, and it never gets the 'not yet verified' text.
export function listStatus(ctx, ca) {
  const ls = ca.list_status;
  if (ls && ls.v === 'none_yet') return html`${code(ctx, 'list_status', 'none_yet')}${ls.status === 'secondary' ? secondaryMark(ctx) : ''}${cite(ctx, 'ca', ca.sources, ls.src || [])}`;
  return sv(ctx, ls, 'ca', ca.sources, (v) => code(ctx, 'list_status', v));
}

function candidates(ctx) {
  const { ca, L, el } = ctx;
  if (!ca) return section(ctx, 'candidates', coverageOf(el) === 'basic' ? notResearched(ctx) : dataPending(ctx));
  const list = sortCandidates(ca);
  if (!list.length && coverageOf(el) === 'basic') return section(ctx, 'candidates', notResearched(ctx));
  const ost = factsState(ctx.j, ctx.st);
  const partisan = el && el.office && svOk(el.office.partisan) ? el.office.partisan.v : (ost && svOk(ost.partisan) ? ost.partisan.v : null);
  const contests = new Map((((el && el.next_election) || {}).contests || []).map((c) => [c.contest_id, c]));
  const ordered = list.length && list.every((c) => Number.isInteger(c.ballot_order));
  return section(ctx, 'candidates', html`
<p>${L.t('cand.cycle', { year: cycleYear(ctx, ca.cycle) })} ${L.t('cand.list_status')} ${listStatus(ctx, ca)}</p>
${list.length ? html`<p class="note">${L.t(ordered ? 'cand.order_ballot' : 'cand.order_alpha')}</p>
<ul class="cards">${list.map((c) => html`<li class="card">
<h3 class="card-name">${bdi(ctx, c.name)}</h3>
<dl>
${c.incumbent ? html`<dt>${L.t('cand.role')}</dt><dd>${L.t('cand.incumbent')}</dd>` : ''}
${partisan !== false && c.party ? html`<dt>${L.t('cand.party')}</dt><dd>${sv(ctx, c.party, 'ca', ca.sources, (v) => partyLabel(ctx, v))}</dd>` : ''}
<dt>${L.t('cand.status')}</dt><dd>${sv(ctx, c.status, 'ca', ca.sources, (v) => code(ctx, 'cand_status', v))}</dd>
${(c.contest_ids || []).length ? html`<dt>${L.t('cand.contests')}</dt><dd>${join(c.contest_ids.map((id) => contests.has(id) ? contestLabel(ctx, contests.get(id)) : id), ', ')}</dd>` : ''}
</dl>
<ul class="links">
${svOk(c.campaign_url) ? html`<li>${svLink(ctx, c.campaign_url, 'ca', ca.sources, L.t('cand.campaign'), 'campaign_site')}</li>` : ''}
${svOk(c.official_url) ? html`<li>${svLink(ctx, c.official_url, 'ca', ca.sources, L.t('cand.official'), 'source')}</li>` : ''}
</ul>
${ctx.site.repo_url ? html`<p class="card-report">${reportLinks(ctx, { title: `[${c.id}] ${L.isEn ? 'correction' : L.code}` })[0]}</p>` : ''}
</li>`)}</ul>` : html`<p>${L.t('cand.none')}</p>`}`);
}

// ---- sources ----------------------------------------------------------------------

function sources(ctx) {
  const { L, fmt } = ctx;
  const list = ctx.S.list();
  if (!list.length) return section(ctx, 'sources', html`<p>${L.t('src.none')}</p>`);
  return section(ctx, 'sources', html`<ol class="sources">${list.map(({ key, src }) => html`<li id="src-${key}">
${isUrl(src.url) ? html`<a href="${src.url}" data-link-kind="source" data-source-id="${key}">${bdi(ctx, src.title || src.url)}</a>` : bdi(ctx, src.title || '')}${src.publisher ? html` · ${bdi(ctx, src.publisher)}` : ''} ·
${L.t(`tier.${src.tier === 'official' ? 'official' : 'secondary'}`)}${src.retrieved ? ' ·' : ''}
${src.retrieved ? L.t('src.retrieved', { date: bdi(ctx, fmt.date(src.retrieved)) }) : ''}
${isUrl(src.archived_url) ? html` <a href="${src.archived_url}" data-link-kind="source" data-source-id="${key}">${L.t('src.archived')}</a>` : ''}
</li>`)}</ol>`);
}

// ---- page ---------------------------------------------------------------------------

export function jurisdictionPage(ctx) {
  const { j, st, el, L } = ctx;
  ctx.votes = el ? computeVotes(el.history || [], j.census || {}, primaryAccessOf(el, factsState(j, st))) : null;
  const office = officeTitle(ctx, j, st);
  const pending = !el;
  const toc = html`<nav class="toc" aria-label="${L.text('jur.toc_label')}"><ul>${SECTIONS.map((s) => html`<li><a href="#${s}">${L.t(`section.${s}`)}</a></li>`)}</ul></nav>`;
  // Order matters: sources are registered while earlier sections render.
  const body = [overview(ctx), dates(ctx), howToVote(ctx), calendar(ctx), votes(ctx), candidates(ctx), indexSection(ctx, section), sources(ctx)];
  const title = L.text('jur.title', { office: officeTitleText(ctx, j, st), jurisdiction: jurName(j) });
  return {
    title,
    body: html`<p class="breadcrumb"><a href="${ctx.link('places/')}">${L.t('nav.places')}</a></p>
<h1>${L.t('jur.title', { office, jurisdiction: bdi(ctx, jurName(j)) })}</h1>
${pending ? html`<p class="pending-banner">${L.t('jur.pending_note')}</p>` : ''}
${coverageOf(el) === 'basic' ? html`<p class="pending-banner basic-banner">${L.t('jur.basic_note')}</p>` : ''}
${el && el.last_reviewed ? html`<p class="note">${L.t('jur.last_reviewed', { date: bdi(ctx, ctx.fmt.date(el.last_reviewed)) })}</p>` : ''}
${toc}
${join(body, '\n')}`,
  };
}
