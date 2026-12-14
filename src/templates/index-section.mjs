// Candidate index display (plan sections 5.8 and 8).
// Numbers and the bar appear only for reviewed scores. Drafts show a fixed
// "pending review" text with no number, bar or position.

import { html, join, bdi, code, dataPending, isUrl, coverageOf, notResearched, scopeNotApplicable } from './parts.mjs';

export function surname(c, jid, cycle) {
  const prefix = `${jid}-${cycle}-`;
  if (c.id && c.id.startsWith(prefix)) return c.id.slice(prefix.length).split('-')[0];
  const parts = String(c.name || '').trim().split(/\s+/);
  return (parts[parts.length - 1] || '').toLowerCase();
}

// Ballot order when every candidate has one; otherwise alphabetical by surname.
export function sortCandidates(ca) {
  const list = (ca.candidates || []).slice();
  if (list.length && list.every((c) => Number.isInteger(c.ballot_order))) {
    return list.sort((a, b) => a.ballot_order - b.ballot_order);
  }
  const key = (c) => surname(c, ca.jurisdiction_id, ca.cycle);
  return list.sort((a, b) => key(a).localeCompare(key(b), 'en') || String(a.name).localeCompare(String(b.name), 'en'));
}

// Display state for one candidate's score file.
export function scoreState(score) {
  if (!score) return 'none';
  if (score.status !== 'reviewed') return 'pending';
  if (!score.composite || score.composite.value === null || score.composite.value === undefined) return 'insufficient';
  return 'reviewed';
}

// Marker position class: value 1.0-5.0 in steps of 0.1 -> ix-p0 ... ix-p40.
export function markerClass(value, min = 1, max = 5) {
  const v = Math.min(max, Math.max(min, value));
  return `ix-p${Math.round(((v - min) / (max - min)) * 40)}`;
}

function bar(ctx, rubric, value) {
  const { L, fmt } = ctx;
  const label = L.text('index.value_label', {
    value: fmt.dec1(value), min: fmt.int(rubric.scale.min), max: fmt.int(rubric.scale.max),
    min_label: rubric.scale.label_min.s, max_label: rubric.scale.label_max.s,
  });
  return html`<div class="ix-bar" role="img" aria-label="${label}">
<span class="ix-track"><span class="ix-marker ${markerClass(value, rubric.scale.min, rubric.scale.max)}"></span></span>
<span class="ix-ends" aria-hidden="true"><span>${bdi(ctx, fmt.int(rubric.scale.min))} ${L.pickHtml(rubric.scale.label_min)}</span><span>${bdi(ctx, fmt.int(rubric.scale.max))} ${L.pickHtml(rubric.scale.label_max)}</span></span>
</div>`;
}

function dimRows(ctx, rubric, score, group) {
  const { L, fmt } = ctx;
  const dims = rubric.dimensions.filter((d) => d.group === group);
  // Dimensions that do not apply to this office's case scope (plan-round3 2.7)
  // are shown as such whatever the score file holds.
  const na = scopeNotApplicable(ctx.j);
  return dims.map((d) => {
    if (na.has(d.code)) return html`<tr><th scope="row">${L.pickHtml(d.name)}</th><td>${L.t('index.na_scope')}</td><td>–</td><td>–</td></tr>`;
    const s = (score.dimensions || {})[d.code];
    let val;
    if (!s) val = L.t('index.dim_null');
    else if (s.na) val = L.t('index.na');
    else if (s.score === null || s.score === undefined) val = L.t('index.dim_null');
    else val = bdi(ctx, fmt.int(s.score));
    return html`<tr><th scope="row">${L.pickHtml(d.name)}</th><td>${val}</td><td>${s && s.confidence ? code(ctx, 'confidence', s.confidence) : '–'}</td><td>${s && (s.evidence_ids || []).length ? join(s.evidence_ids.map((id) => html`<a href="#ev-${score.candidate_id}-${id}">${bdi(ctx, id)}</a>`), ', ') : '–'}</td></tr>`;
  });
}

function evidenceList(ctx, cid, ev, ids) {
  const { L, fmt } = ctx;
  const items = ((ev && ev.items) || []).filter((it) => ids.has(it.id));
  if (!items.length) return '';
  return html`<h4>${L.t('index.evidence_heading')}</h4><ol class="evidence">${items.map((it) => html`<li id="ev-${cid}-${it.id}">
<span class="tag">${bdi(ctx, it.id)}</span> ${code(ctx, 'evidence_type', it.type)} · ${code(ctx, 'dimension', it.dimension)}<br>
${L.fromMap({ en: it.summary_en, ...(it.summary || {}) }) || ''}
${it.quote ? html`<br><q lang="en" dir="ltr">${it.quote}</q>` : ''}
<br>${isUrl(it.url) ? html`<a href="${it.url}" data-link-kind="source" data-source-id="ev-${it.id}">${bdi(ctx, it.publisher || it.url)}</a>` : bdi(ctx, it.publisher || '')}${it.published ? html`, ${bdi(ctx, fmt.date(it.published))}` : ''}${it.retrieved ? html`. ${L.t('src.retrieved', { date: bdi(ctx, fmt.date(it.retrieved)) })}` : ''}
</li>`)}</ol>`;
}

function card(ctx, rubric, c) {
  const { L, fmt, data } = ctx;
  const score = data.scores.get(c.id);
  const state = scoreState(score);
  let body;
  if (state === 'none') body = html`<p class="ix-status">${L.t('index.none')}</p>`;
  else if (state === 'pending') body = html`<p class="ix-status">${L.t('index.pending')}</p>`;
  else if (state === 'insufficient') body = html`<p class="ix-status">${L.t('index.insufficient')}</p>`;
  else {
    const comp = score.composite;
    const ids = new Set(Object.values(score.dimensions || {}).flatMap((d) => d.evidence_ids || []));
    body = html`<p class="ix-value">${L.t('index.value', { value: bdi(ctx, fmt.dec1(comp.value)) })}</p>
${rubric ? bar(ctx, rubric, comp.value) : ''}
<p class="note">${L.t('index.range', { min: bdi(ctx, fmt.int(comp.min)), max: bdi(ctx, fmt.int(comp.max)), n: bdi(ctx, fmt.int(comp.n_dims)) })} ${comp.confidence ? L.t('index.confidence', { level: code(ctx, 'confidence', comp.confidence) }) : ''}</p>
${score.summary ? html`<p>${L.fromMap(score.summary)}</p>` : ''}
${rubric ? html`<details><summary>${L.t('index.details')}</summary>
<div class="table-wrap"><table><caption>${L.t('index.dims_caption')}</caption>
<thead><tr><th scope="col">${L.t('index.col.dimension')}</th><th scope="col">${L.t('index.col.score')}</th><th scope="col">${L.t('index.col.confidence')}</th><th scope="col">${L.t('index.col.evidence')}</th></tr></thead>
<tbody>${dimRows(ctx, rubric, score, 'composite')}</tbody></table></div>
<div class="table-wrap"><table><caption>${L.t('index.standalone_caption')}</caption>
<thead><tr><th scope="col">${L.t('index.col.dimension')}</th><th scope="col">${L.t('index.col.score')}</th><th scope="col">${L.t('index.col.confidence')}</th><th scope="col">${L.t('index.col.evidence')}</th></tr></thead>
<tbody>${dimRows(ctx, rubric, score, 'standalone')}</tbody></table></div>
${evidenceList(ctx, c.id, data.evidence.get(c.id), ids)}
</details>` : ''}
${score.reviewed && score.reviewed.date ? html`<p class="note">${L.t('index.reviewed_on', { date: bdi(ctx, fmt.date(score.reviewed.date)) })}</p>` : ''}`;
  }
  return html`<li class="card ix-card" data-score-state="${state}"><h3 class="card-name">${bdi(ctx, c.name)}</h3>${body}</li>`;
}

export function indexSection(ctx, section) {
  const { ca, L } = ctx;
  const basic = coverageOf(ctx.el) === 'basic';
  // plan-round3 2.7: an office that prosecutes misdemeanors only leaves two topics out.
  const scopeNote = scopeNotApplicable(ctx.j).size ? html`<p class="note scope-note">${L.t('index.city_note')}</p>` : '';
  if (!ca) return section(ctx, 'index', html`${basic ? notResearched(ctx) : dataPending(ctx)}${scopeNote}`);
  const rubric = L.rubric();
  const list = sortCandidates(ca);
  if (!list.length && basic) return section(ctx, 'index', html`${notResearched(ctx)}${scopeNote}`);
  return section(ctx, 'index', html`
<p class="ix-neutral"><strong>${L.t('index.neutral')}</strong></p>
<p>${L.t('index.intro')} <a href="${ctx.link('methodology/')}#rubric">${L.t('index.method_link')}</a></p>
${scopeNote ? html`${scopeNote}
` : ''}${rubric ? '' : html`<p class="note">${L.t('index.rubric_pending')}</p>`}
${list.length ? html`<ul class="cards">${list.map((c) => card(ctx, rubric, c))}</ul>` : html`<p>${L.t('cand.none')}</p>`}`);
}
