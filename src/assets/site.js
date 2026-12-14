// Site behaviour: language preference, calendar links, places filter,
// statistics switch and consent notice. Nothing typed here leaves the browser.

// --- calendar links (plan 11) -------------------------------------------------

export function calendarLinks(icsHref, pageHref, name) {
  const abs = new URL(icsHref, pageHref);
  const https = abs.href;
  const webcal = https.replace(/^https?:/, 'webcal:');
  return {
    apple: webcal,
    google: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`,
    outlook: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(https)}&name=${encodeURIComponent(name || '')}`,
    download: https,
  };
}

// --- places filter ------------------------------------------------------------

export function rowMatches(row, f) {
  if (f.state && row.state !== f.state) return false;
  if (f.status && row.status !== f.status) return false;
  if (f.band && row.band !== f.band) return false;
  const q = String(f.text || '').trim().toLowerCase();
  if (q && !String(row.name || '').includes(q)) return false;
  return true;
}

// --- statistics preference ------------------------------------------------------

export function statsEnabled(storage, consentMode) {
  const get = (k) => { try { return storage.getItem(k); } catch { return null; } };
  if (get('stats_optout') === '1') return false;
  if (consentMode === 'opt-in') return get('stats_optin') === '1';
  return true;
}

export function setStats(storage, on, consentMode) {
  try {
    if (on) {
      storage.removeItem('stats_optout');
      if (consentMode === 'opt-in') storage.setItem('stats_optin', '1');
    } else {
      storage.setItem('stats_optout', '1');
      storage.removeItem('stats_optin');
    }
  } catch { /* storage unavailable */ }
}

export function privacySignal(nav) {
  return !!nav && (nav.globalPrivacyControl === true || nav.doNotTrack === '1');
}

// Should the consent notice show? Only when a collector exists and mode is notice/opt-in.
export function showNotice(storage, consentMode, nav) {
  if (consentMode !== 'notice' && consentMode !== 'opt-in') return false;
  if (privacySignal(nav)) return false;
  const get = (k) => { try { return storage.getItem(k); } catch { return null; } };
  if (get('stats_notice_seen') === '1' || get('stats_optout') === '1') return false;
  if (consentMode === 'opt-in' && get('stats_optin') === '1') return false;
  return true;
}

// --- language switcher ------------------------------------------------------------

// Should an event close the open switcher? Escape, or a click outside it.
export function shouldCloseSwitcher(ev, details) {
  if (!details || !details.open) return false;
  if (ev.type === 'keydown') return ev.key === 'Escape';
  if (ev.type === 'click') return !details.contains(ev.target);
  return false;
}

// --- wiring -------------------------------------------------------------------

function local(w) { try { return w.localStorage; } catch { return null; } }

function init(w) {
  const doc = w.document;
  const store = local(w);

  for (const a of doc.querySelectorAll('a[data-lang-switch]')) {
    a.addEventListener('click', () => { try { store && store.setItem('lang_pref', a.getAttribute('data-lang-switch')); } catch { /* ignore */ } });
  }

  // The switcher is a <details> element and works without this script. With
  // it, Escape or a click outside also closes the list (22 entries on a phone).
  const sw = doc.querySelector('details.lang-switch');
  if (sw) {
    const close = (ev) => {
      if (!shouldCloseSwitcher(ev, sw)) return;
      sw.open = false;
      if (ev.type === 'keydown') { const s = sw.querySelector('summary'); if (s) s.focus(); }
    };
    doc.addEventListener('keydown', close);
    doc.addEventListener('click', close);
  }

  for (const box of doc.querySelectorAll('[data-ics]')) {
    const links = calendarLinks(box.getAttribute('data-ics'), w.location.href, box.getAttribute('data-cal-name'));
    for (const a of box.querySelectorAll('a[data-cal-action]')) {
      const kind = a.getAttribute('data-cal-action');
      if (kind === 'download') continue;
      a.href = links[kind];
      if (kind !== 'apple') { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      a.hidden = false;
    }
  }

  const filters = doc.getElementById('place-filters');
  if (filters) {
    filters.hidden = false;
    const rows = [...doc.querySelectorAll('tr[data-state]')];
    const groups = [...doc.querySelectorAll('[data-state-group]')];
    const count = doc.getElementById('f-count');
    // data-locale is the build's format locale, so languages without browser data still format the same way.
    const nf = new Intl.NumberFormat((count && count.dataset.locale) || doc.documentElement.lang || 'en');
    const val = (id) => (doc.getElementById(id) || {}).value || '';
    const apply = () => {
      const f = { text: val('f-text'), state: val('f-state'), status: val('f-status'), band: val('f-band') };
      let shown = 0;
      for (const r of rows) {
        const ok = rowMatches({ state: r.dataset.state, status: r.dataset.status, band: r.dataset.band, name: r.dataset.name }, f);
        r.hidden = !ok;
        if (ok) shown++;
      }
      for (const g of groups) g.hidden = !g.querySelector('tr[data-state]:not([hidden])');
      if (count) count.textContent = (count.dataset.template || '{n}').replace('{n}', nf.format(shown));
    };
    filters.addEventListener('input', apply);
    filters.addEventListener('change', apply);
    apply();
  }

  const toggle = doc.getElementById('stats-toggle');
  if (toggle && store) {
    const mode = toggle.getAttribute('data-consent') || 'none';
    const state = doc.getElementById('stats-state');
    const render = () => {
      const on = statsEnabled(store, mode);
      toggle.textContent = toggle.getAttribute(on ? 'data-label-on' : 'data-label-off');
      if (state) state.textContent = privacySignal(w.navigator) ? state.getAttribute('data-signal') : '';
    };
    toggle.addEventListener('click', () => { setStats(store, !statsEnabled(store, mode), mode); render(); });
    render();
  }

  const notice = doc.getElementById('consent');
  if (notice && store) {
    const mode = doc.body.getAttribute('data-consent');
    if (showNotice(store, mode, w.navigator)) notice.hidden = false;
    notice.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-consent-action]');
      if (!b) return;
      const action = b.getAttribute('data-consent-action');
      try {
        store.setItem('stats_notice_seen', '1');
        if (action === 'off' || action === 'decline') setStats(store, false, mode);
        if (action === 'allow') { setStats(store, true, mode); doc.dispatchEvent(new w.CustomEvent('stats-consent')); }
      } catch { /* ignore */ }
      notice.hidden = true;
    });
  }
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init(window));
  else init(window);
}
