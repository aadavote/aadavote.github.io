// Home, places, long-form pages, 404 and the root language redirect.

import { html, join, raw, bdi, code, officeTitle, jurName, contestLabel, svOk, isUrl, stateName, coverageOf, COVERAGE_LEVELS } from './parts.mjs';
import { render as renderMd, firstHeading } from '../../build/lib/md.mjs';
import { computeVotes, band } from '../../build/lib/votes.mjs';
import { primaryAccessOf } from './jurisdiction.mjs';
import { addMonths } from '../../build/lib/format.mjs';
import { head } from './layout.mjs';

function byState(ctx) {
  const groups = new Map();
  for (const j of ctx.data.jurisdictions) {
    if (!groups.has(j.state)) groups.set(j.state, []);
    groups.get(j.state).push(j);
  }
  const name = (s) => stateName(ctx.data, s);
  return [...groups.entries()].sort((a, b) => name(a[0]).localeCompare(name(b[0]), 'en')).map(([s, list]) => ({ code: s, name: name(s), list }));
}

// Verified contest dates inside the upcoming window, sorted by date.
export function upcoming(data, today, months) {
  const end = addMonths(today, months);
  const out = [];
  for (const j of data.jurisdictions) {
    const el = data.elections.get(j.id);
    if (!el || !el.next_election) continue;
    for (const c of el.next_election.contests || []) {
      if (c.date && c.date.status === 'verified' && c.date.v >= today && c.date.v <= end) out.push({ j, c, date: c.date.v });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.j.id.localeCompare(b.j.id));
}

export function homePage(ctx) {
  const { L, fmt } = ctx;
  const up = upcoming(ctx.data, ctx.buildDate, ctx.site.upcoming_window_months);
  const groups = byState(ctx);
  return {
    title: null,
    body: html`<h1>${L.t('home.title')}</h1>
<p class="lead">${L.t('home.intro')}</p>
<p>${L.t('home.questions')}</p>
<section aria-labelledby="h-upcoming"><h2 id="h-upcoming">${L.t('home.upcoming_heading', { months: bdi(ctx, fmt.int(ctx.site.upcoming_window_months)) })}</h2>
${up.length ? html`<div class="table-wrap"><table><thead><tr><th scope="col">${L.t('home.col.date')}</th><th scope="col">${L.t('home.col.jurisdiction')}</th><th scope="col">${L.t('home.col.contest')}</th></tr></thead>
<tbody>${up.map((u) => html`<tr><td>${bdi(ctx, fmt.date(u.date))}</td><th scope="row"><a href="${ctx.link(`j/${u.j.id}/`)}">${bdi(ctx, jurName(u.j))}</a></th><td>${contestLabel(ctx, u.c)}${u.c.conditional ? html`<br><span class="note">${L.t('dates.conditional')}</span>` : ''}</td></tr>`)}</tbody></table></div>`
    : html`<p>${L.t('home.upcoming_none')}</p>`}
</section>
<section aria-labelledby="h-browse"><h2 id="h-browse">${L.t('home.browse_heading')}</h2>
<p><a href="${ctx.link('places/')}">${L.tp('home.places_link', ctx.data.jurisdictions.length, { n: bdi(ctx, fmt.int(ctx.data.jurisdictions.length)) })}</a></p>
<div class="states">${groups.map((g) => html`<div class="state-group"><h3>${bdi(ctx, g.name)}</h3><ul>${g.list.map((j) => html`<li><a href="${ctx.link(`j/${j.id}/`)}">${bdi(ctx, jurName(j))}</a></li>`)}</ul></div>`)}</div>
</section>
<section aria-labelledby="h-nonpartisan"><h2 id="h-nonpartisan">${L.t('home.nonpartisan_heading')}</h2>
<p>${L.t('home.nonpartisan_text')}</p></section>`,
  };
}

function nextCycleText(ctx, el) {
  const { L, fmt } = ctx;
  const cy = el && el.next_election && el.next_election.cycle;
  if (!cy || cy.v === null || cy.v === undefined) return L.t('status.not_yet_verified');
  if (cy.status === 'unverified') return L.t('status.expected_year', { year: bdi(ctx, fmt.year(cy.v)) });
  return html`${bdi(ctx, fmt.year(cy.v))}${cy.status === 'secondary' ? html` <span class="mark-secondary">${L.t('status.secondary_mark')}</span>` : ''}`;
}

export function placesPage(ctx) {
  const { L, fmt, data } = ctx;
  const groups = byState(ctx);
  const bands = ['le5', '5to25', '25to100', 'gt100', 'na'];
  const rowFor = (j) => {
    const el = data.elections.get(j.id);
    const st = data.states[j.state];
    const v = el ? computeVotes(el.history || [], j.census || {}, primaryAccessOf(el, st)) : null;
    const s = v && v.reference && v.reference.shares.n_add ? v.reference.shares.n_add.s : null;
    const b = band(s);
    const status = coverageOf(el);
    const c = j.census || {};
    return html`<tr data-state="${j.state}" data-status="${status}" data-band="${b}" data-name="${jurName(j).toLowerCase()} ${(j.counties || []).map((k) => k.name_en.toLowerCase()).join(' ')} ${(j.places || []).map((p) => p.name_en.toLowerCase()).join(' ')}">
<th scope="row"><a href="${ctx.link(`j/${j.id}/`)}">${bdi(ctx, jurName(j))}</a></th>
<td>${officeTitle(ctx, j, st)}</td>
<td>${bdi(ctx, fmt.pct(c.asian_alone_share))}</td>
<td>${bdi(ctx, fmt.int(c.asian_cvap))}</td>
<td>${el ? nextCycleText(ctx, el) : '–'}</td>
<td>${L.t(`places.status.${status}`)}</td>
<td>${s === null ? L.t('band.na') : html`${bdi(ctx, fmt.pct(s))}<br><span class="note">${L.t(`band.${b}`)}</span>`}</td>
</tr>`;
  };
  return {
    title: L.text('places.title'),
    body: html`<h1>${L.t('places.title')}</h1>
<p>${L.t('places.intro')}</p>
<div class="filters" id="place-filters" hidden>
<p class="note">${L.t('places.filter_note')}</p>
<label>${L.t('places.filter_text')} <input type="search" id="f-text" autocomplete="off" spellcheck="false"></label>
<label>${L.t('places.filter_state')} <select id="f-state"><option value="">${L.t('places.all')}</option>${groups.map((g) => html`<option value="${g.code}">${g.name}</option>`)}</select></label>
<label>${L.t('places.filter_status')} <select id="f-status"><option value="">${L.t('places.all')}</option>${COVERAGE_LEVELS.map((c) => html`<option value="${c}">${L.t(`places.status.${c}`)}</option>`)}</select></label>
<label>${L.t('places.filter_band')} <select id="f-band"><option value="">${L.t('places.all')}</option>${bands.map((b) => html`<option value="${b}">${L.t(`band.${b}`)}</option>`)}</select></label>
<p id="f-count" aria-live="polite" data-template="${L.text('places.results', { n: '{n}' })}" data-locale="${fmt.locale || L.bcp47}"></p>
</div>
${groups.map((g) => html`<div class="table-wrap state-table" data-state-group="${g.code}"><table>
<caption>${bdi(ctx, g.name)}</caption>
<thead><tr><th scope="col">${L.t('places.col.jurisdiction')}</th><th scope="col">${L.t('places.col.office')}</th><th scope="col">${L.t('places.col.asian_share')}</th><th scope="col">${L.t('places.col.asian_cvap')}</th><th scope="col">${L.t('places.col.next_election')}</th><th scope="col">${L.t('places.col.data')}</th><th scope="col">${L.t('places.col.band')}</th></tr></thead>
<tbody>${g.list.map(rowFor)}</tbody></table></div>`)}
<p class="note">${L.t('places.band_note')}</p>`,
  };
}

// ---- long-form pages ---------------------------------------------------------

function rubricBlock(ctx) {
  const { L, fmt } = ctx;
  const r = L.rubric();
  if (!r) return { html: html`<div id="rubric"><p>${L.t('index.rubric_pending')}</p></div>`.s, block: true };
  const dimTable = (group) => r.dimensions.filter((d) => d.group === group).map((d) => html`<div class="rubric-dim">
<h4>${L.pickHtml(d.name)} <span class="note">(${bdi(ctx, d.code)}${d.applies === 'death_penalty_states' ? html`; ${L.t('rubric.applies_dp')}` : ''})</span></h4>
<p>${L.pickHtml(d.question)}</p>
<div class="table-wrap"><table><thead><tr><th scope="col">${L.t('rubric.col.score')}</th><th scope="col">${L.t('rubric.col.anchor')}</th></tr></thead>
<tbody>${Object.keys(d.anchors).sort().map((k) => html`<tr><th scope="row">${bdi(ctx, fmt.int(Number(k)))}</th><td>${L.pickHtml(d.anchors[k])}</td></tr>`)}</tbody></table></div>
</div>`);
  const out = html`<div id="rubric">
<p>${L.t('rubric.scale', { min: bdi(ctx, fmt.int(r.scale.min)), max: bdi(ctx, fmt.int(r.scale.max)), min_label: L.pickHtml(r.scale.label_min), max_label: L.pickHtml(r.scale.label_max), version: bdi(ctx, fmt.int(r.version)) })}</p>
<p><strong>${L.t('index.neutral')}</strong></p>
<h3>${L.t('rubric.composite_heading')}</h3>
${dimTable('composite')}
<h3>${L.t('rubric.standalone_heading')}</h3>
${dimTable('standalone')}
${r.evidence_rules.length ? html`<h3>${L.t('rubric.evidence_heading')}</h3><ol>${r.evidence_rules.map((x) => html`<li>${L.pickHtml(x)}</li>`)}</ol>` : ''}
${Object.keys(r.confidence_rules).length ? html`<h3>${L.t('rubric.confidence_heading')}</h3><ul>${Object.entries(r.confidence_rules).map(([k, v]) => html`<li><strong>${code(ctx, 'confidence', k)}</strong>: ${L.pickHtml(v)}</li>`)}</ul>` : ''}
</div>`;
  return { html: out.s, block: true };
}

// Source link for an excluded entry (namespace 'ex').
function excludedSource(ctx, source) {
  const { L, fmt } = ctx;
  if (!source || !isUrl(source.url)) return '';
  const entry = source.id ? ctx.S.add('ex', [source], source.id) : null;
  const sid = entry && /^[a-z0-9_-]{1,40}$/.test(entry.key) ? entry.key : null;
  return html` (<a href="${source.url}" data-link-kind="source"${sid ? html` data-source-id="${sid}"` : ''}>${bdi(ctx, source.title || source.publisher || source.url)}</a>${source.retrieved ? html` · ${L.t('src.retrieved', { date: bdi(ctx, fmt.date(source.retrieved)) })}` : ''})`;
}

// Plan 21.1: jurisdictions where the local prosecutor is appointed. Renders
// nothing, not even the heading, when there are none.
function appointedBlock(ctx) {
  const { L, fmt } = ctx;
  const list = ctx.data.excludedJurisdictions || [];
  if (!list.length) return '';
  const stName = (s) => stateName(ctx.data, s);
  return html`<h2 id="appointed">${L.t('nc.appointed_heading')}</h2>
<div class="excluded">${list.map((e) => html`<div class="excluded-jurisdiction">
<h3>${bdi(ctx, e.name_en)}</h3>
<table class="facts"><tbody>
<tr><th scope="row">${L.t('jur.overview.state')}</th><td>${bdi(ctx, stName(e.state))}</td></tr>
<tr><th scope="row">${L.t('nc.col.share')}</th><td>${bdi(ctx, fmt.pct(e.census && e.census.asian_alone_share))}</td></tr>
</tbody></table>
<p>${code(ctx, 'reason', e.reason_code)}${excludedSource(ctx, e.source)}</p>
</div>`)}</div>`;
}

function excludedBlock(ctx) {
  const { L, fmt } = ctx;
  const list = ctx.data.excluded;
  if (!list.length) return { html: html`<p>${L.t('nc.none')}</p>${appointedBlock(ctx)}`.s, block: true };
  const stName = (s) => stateName(ctx.data, s);
  return {
    block: true,
    html: html`<div class="excluded">${list.map((e) => html`<div class="excluded-state">
<h3>${bdi(ctx, stName(e.state))}</h3>
<p>${code(ctx, 'reason', e.reason_code)}${excludedSource(ctx, e.source)}</p>
${(e.qualifying_counties || []).length ? html`<div class="table-wrap"><table><caption>${L.t('nc.qualifying')}</caption>
<thead><tr><th scope="col">${L.t('nc.col.county')}</th><th scope="col">${L.t('nc.col.share')}</th></tr></thead>
<tbody>${e.qualifying_counties.map((k) => html`<tr><th scope="row">${bdi(ctx, k.name_en)}${k.rule === 'place_share' ? html`<br><span class="note">${L.t('nc.place_share_note')}</span>` : ''}</th><td>${bdi(ctx, fmt.pct(k.asian_alone_share))}</td></tr>`)}</tbody></table></div>` : ''}
</div>`)}</div>
${appointedBlock(ctx)}`.s,
  };
}

function statsToggle(ctx) {
  const { L } = ctx;
  return {
    block: true,
    html: html`<div class="stats-control">
<button type="button" id="stats-toggle" class="button" data-label-on="${L.text('privacy.toggle_on')}" data-label-off="${L.text('privacy.toggle_off')}" data-consent="${ctx.site.analytics.consent_mode}">${L.t('privacy.toggle_on')}</button>
<p id="stats-state" class="note" aria-live="polite" data-signal="${L.text('privacy.signal_on')}"></p>
<p class="note">${L.t('privacy.toggle_nojs')}</p>
</div>`.s,
  };
}

function reportLinksBlock(ctx) {
  const { L } = ctx;
  if (!ctx.site.repo_url) return { html: html`<p>${L.t('about.report_unavailable')}</p>`.s, block: true };
  return {
    block: true,
    html: html`<ul><li><a href="${ctx.issueUrl('error', `[${L.code}] report`)}" data-link-kind="report_issue">${L.t('footer.report_error')}</a></li><li><a href="${ctx.issueUrl('translation', `[${L.code}] translation`)}" data-link-kind="report_issue">${L.t('footer.report_translation')}</a></li></ul>`.s,
  };
}

export function placeholderValues(ctx) {
  const { L, fmt, site, data } = ctx;
  const a = site.analytics;
  return {
    stats_status: { html: html`<p class="stats-status"><strong>${L.t(a.collector_url ? 'privacy.status_on' : 'privacy.status_off')}</strong></p>`.s, block: true },
    stats_toggle: statsToggle(ctx),
    retention_months: { html: bdi(ctx, fmt.int(a.retention_months)).s, block: false },
    min_cell: { html: bdi(ctx, fmt.int(a.min_cell)).s, block: false },
    consent_mode: { html: L.t(`consent_mode.${a.consent_mode}`).s, block: false },
    rubric: rubricBlock(ctx),
    excluded_list: excludedBlock(ctx),
    report_links: reportLinksBlock(ctx),
    acs_period: { html: bdi(ctx, (data.acs && data.acs.period) || '').s, block: false },
    jurisdiction_count: { html: bdi(ctx, fmt.int(data.jurisdictions.length)).s, block: false },
    upcoming_months: { html: bdi(ctx, fmt.int(site.upcoming_window_months)).s, block: false },
    translation_count: { html: bdi(ctx, fmt.int(translations(ctx).length)).s, block: false },
    language_list: { html: languageList(ctx), block: false },
  };
}

// Every configured language except English, in config/languages.json order
// (not only the ones in this build), so the About page never lists a stale set.
function translations(ctx) {
  return (ctx.allLanguages || ctx.languages).filter((l) => l.code !== 'en');
}

// Endonyms with their own lang and dir, joined the way this page's language joins a list.
export function languageList(ctx) {
  const items = translations(ctx).map((l) => html`<span lang="${l.bcp47}" dir="${l.dir}">${l.endonym}</span>`.s);
  return ctx.fmt.list ? ctx.fmt.list(items, (sep) => html`${sep}`.s) : items.join(', ');
}

export const PAGE_TYPES = { methodology: 'methodology', privacy: 'privacy', about: 'about', 'not-covered': 'not_covered' };

export function mdPage(ctx, slug) {
  const { md, fallback } = ctx.L.page(slug);
  if (md === null || md === undefined) return { title: slug, body: html`<h1>${slug}</h1>` };
  const bodyHtml = renderMd(md, placeholderValues(ctx));
  const title = firstHeading(md) || slug;
  const wrapped = fallback ? `<div lang="en" dir="ltr" class="fallback">${bodyHtml}</div>` : bodyHtml;
  return { title, body: raw(`<article class="prose">${wrapped}</article>`) };
}

export function notFoundBody(ctx) {
  const { L } = ctx;
  return html`<h1>${L.t('notfound.title')}</h1>
<p>${L.t('notfound.text')}</p>
<ul class="lang-list">${ctx.languages.map((l) => html`<li><a href="${ctx.root}${l.code}/" lang="${l.bcp47}" hreflang="${l.bcp47}" dir="${l.dir}">${l.endonym}</a></li>`)}</ul>`;
}

// Root /index.html: tiny redirect page.
export function rootPage(ctx) {
  const { L } = ctx;
  return `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
${head(ctx, L.text(ctx.site.site_name_key))}
<noscript><meta http-equiv="refresh" content="0; url=${ctx.site.default_lang}/"></noscript>
<script type="module" src="assets/lang-redirect.js"></script>
</head>
<body data-langs="${ctx.languages.map((l) => l.code).join(',')}" data-default-lang="${ctx.site.default_lang}" data-consent="${ctx.site.analytics.consent_mode}"${ctx.site.analytics.collector_url ? html` data-collector="${ctx.site.analytics.collector_url}"` : ''} data-page-type="redirect" data-lang="en">
<main id="main">
${html`<h1>${L.t(ctx.site.site_name_key)}</h1>
<p>${L.t('redirect.text')}</p>
<ul class="lang-list">${ctx.languages.map((l) => html`<li><a href="${l.code}/" lang="${l.bcp47}" hreflang="${l.bcp47}" dir="${l.dir}" data-lang-switch="${l.code}">${l.endonym}</a></li>`)}</ul>`}
</main>
</body>
</html>
`;
}
