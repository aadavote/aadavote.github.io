// Page shell: head with CSP and referrer policy, header, switcher, footer.

import { html, join } from '../../build/lib/render.mjs';

export function csp(collectorOrigin) {
  const connect = collectorOrigin ? `'self' ${collectorOrigin}` : `'self'`;
  return `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src ${connect}; base-uri 'none'; form-action 'none'`;
}

export function head(ctx, title, extra = '') {
  const { site } = ctx;
  return html`<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp(site.collectorOrigin)}">
<meta name="referrer" content="no-referrer">
<title>${title}</title>
<link rel="stylesheet" href="${ctx.asset('site.css')}">
${extra}<script type="module" src="${ctx.asset('site.js')}"></script>
<script type="module" src="${ctx.asset('analytics.js')}"></script>`;
}

function bodyAttrs(ctx, pageType, jid) {
  const a = ctx.site.analytics;
  return html` data-lang="${ctx.L.code}" data-page-type="${pageType}"${jid ? html` data-jid="${jid}"` : ''} data-consent="${a.consent_mode}"${a.collector_url ? html` data-collector="${a.collector_url}"` : ''}`;
}

function hreflang(ctx) {
  if (!ctx.site.base_url) return '';
  const links = ctx.languages.map((l) => html`<link rel="alternate" hreflang="${l.bcp47}" href="${ctx.site.base_url}${l.code}/${ctx.pagePath}">\n`);
  links.push(html`<link rel="alternate" hreflang="x-default" href="${ctx.site.base_url}${ctx.site.default_lang}/${ctx.pagePath}">\n`);
  return join(links);
}

function nav(ctx) {
  const items = [['', 'nav.home'], ['places/', 'nav.places'], ['methodology/', 'nav.methodology'], ['about/', 'nav.about']];
  return html`<nav class="site-nav" aria-label="${ctx.L.text('nav.label')}"><ul>${items.map(([p, k]) =>
    html`<li><a href="${ctx.link(p)}"${ctx.pagePath === p ? html` aria-current="page"` : ''}>${ctx.L.t(k)}</a></li>`)}</ul></nav>`;
}

function switcher(ctx) {
  // The 404 page is always English, also in a build that leaves English out (--langs).
  const cur = ctx.languages.find((l) => l.code === ctx.L.code) || { code: 'en', bcp47: 'en', dir: 'ltr', endonym: 'English' };
  return html`<details class="lang-switch">
<summary><span class="lang-label">${ctx.L.t('nav.language')}</span> <span lang="${cur.bcp47}" dir="${cur.dir}">${cur.endonym}</span></summary>
<ul>${ctx.languages.map((l) => html`<li><a href="${ctx.root}${l.code}/${ctx.pagePath}" lang="${l.bcp47}" hreflang="${l.bcp47}" dir="${l.dir}" data-lang-switch="${l.code}"${l.code === ctx.L.code ? html` aria-current="true"` : ''}>${l.endonym}</a></li>`)}</ul>
</details>`;
}

export function reportLinks(ctx, opts = {}) {
  if (!ctx.site.repo_url) return [];
  const title = opts.title || `[${ctx.L.code}] ${ctx.pagePath || 'home'}`;
  const out = [html`<a href="${ctx.issueUrl('error', title)}" data-link-kind="report_issue">${ctx.L.t('footer.report_error')}</a>`];
  if (!ctx.L.isEn || opts.translation) out.push(html`<a href="${ctx.issueUrl('translation', title)}" data-link-kind="report_issue">${ctx.L.t('footer.report_translation')}</a>`);
  return out;
}

function footer(ctx) {
  const links = [
    html`<a href="${ctx.link('privacy/')}">${ctx.L.t('nav.privacy')}</a>`,
    html`<a href="${ctx.link('about/')}">${ctx.L.t('nav.about')}</a>`,
    html`<a href="${ctx.link('not-covered/')}">${ctx.L.t('nav.not_covered')}</a>`,
    ...reportLinks(ctx, { translation: true }),
  ];
  return html`<footer class="site-footer">
<p>${ctx.L.t('footer.nonpartisan')}</p>
<p class="mt-notice">${ctx.L.t(ctx.L.isEn ? 'footer.mt_notice_en' : 'footer.mt_notice')}</p>
<ul class="footer-links">${links.map((l) => html`<li>${l}</li>`)}</ul>
<p class="built">${ctx.L.t('footer.built', { date: ctx.fmt.date(ctx.buildDate) })}</p>
</footer>`;
}

function consentNotice(ctx) {
  const a = ctx.site.analytics;
  if (!a.collector_url || a.consent_mode === 'none') return '';
  const optin = a.consent_mode === 'opt-in';
  return html`<div class="consent" id="consent" role="region" aria-label="${ctx.L.text('consent.label')}" hidden>
<p>${ctx.L.t(optin ? 'consent.optin_text' : 'consent.notice_text')} <a href="${ctx.link('privacy/')}">${ctx.L.t('nav.privacy')}</a></p>
<p class="consent-actions">${optin
    ? html`<button type="button" data-consent-action="allow">${ctx.L.t('consent.allow')}</button> <button type="button" data-consent-action="decline">${ctx.L.t('consent.no_thanks')}</button>`
    : html`<button type="button" data-consent-action="ok">${ctx.L.t('consent.ok')}</button> <button type="button" data-consent-action="off">${ctx.L.t('consent.turn_off')}</button>`}</p>
</div>`;
}

export function layout(ctx, { title, pageType, jid, body }) {
  const siteName = ctx.L.text(ctx.site.site_name_key);
  const fullTitle = title ? `${title} · ${siteName}` : siteName;
  return `<!DOCTYPE html>
<html lang="${ctx.L.bcp47}" dir="${ctx.L.dir}">
<head>
${head(ctx, fullTitle, hreflang(ctx))}
</head>
<body${bodyAttrs(ctx, pageType, jid)}>
${html`<a class="skip-link" href="#main">${ctx.L.t('nav.skip')}</a>
<header class="site-header">
<a class="brand" href="${ctx.link('')}">${ctx.L.t(ctx.site.site_name_key)}</a>
${nav(ctx)}
${switcher(ctx)}
</header>
<main id="main" tabindex="-1">
${body}
</main>
${footer(ctx)}
${consentNotice(ctx)}`}
</body>
</html>
`;
}
