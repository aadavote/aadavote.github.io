// First-party anonymous statistics client (plan 12.2 and 12.3).
// When collector_url is empty this module does nothing at all.

export const SCHEMA_VERSION = 1;
export const MAX_SEQ = 500;
export const MAX_BYTES = 2048;

const PAGE_TYPES = ['home', 'places', 'jurisdiction', 'methodology', 'privacy', 'about', 'not_covered', 'not_found'];
const SECTIONS = ['overview', 'dates', 'how_to_vote', 'calendar', 'votes', 'candidates', 'index', 'sources'];
const LINK_KINDS = ['election_office', 'register', 'check_registration', 'polling_place', 'mail_ballot', 'early_voting',
  'language_assistance', 'results', 'state_office', 'source', 'campaign_site', 'report_issue'];

const JID = /^[a-z]{2}-[a-z0-9-]{1,40}$/;
const SRC = /^[a-z0-9_-]{1,40}$/;
const LANG = /^[a-z]{2,3}(-[a-z]{2,4})?$/;
const oneOf = (list) => (v) => list.includes(v);
const re = (r) => (v) => typeof v === 'string' && r.test(v);

// Event allowlist: property name -> [validator, required]
export const EVENTS = {
  page_view: { page_type: [oneOf(PAGE_TYPES), true], jurisdiction_id: [re(JID), false] },
  lang_select: { from: [re(LANG), true], to: [re(LANG), true], method: [oneOf(['switcher', 'browser_default', 'stored']), true] },
  calendar_action: { jurisdiction_id: [re(JID), true], action: [oneOf(['google', 'apple', 'outlook', 'download']), true] },
  outbound_click: { link_kind: [oneOf(LINK_KINDS), true], jurisdiction_id: [re(JID), false], source_id: [re(SRC), false] },
  section_view: { section: [oneOf(SECTIONS), true], jurisdiction_id: [re(JID), false] },
  survey_click: {},
};

// 12.2: every condition, in order. Any failure means nothing is sent.
export function shouldSend({ collectorUrl, consentMode, nav, storage }) {
  if (!collectorUrl) return false;
  if (nav && (nav.globalPrivacyControl === true || nav.doNotTrack === '1')) return false;
  const get = (k) => { try { return storage ? storage.getItem(k) : null; } catch { return null; } };
  if (get('stats_optout') === '1') return false;
  if (consentMode === 'opt-in' && get('stats_optin') !== '1') return false;
  if (nav && nav.webdriver === true) return false;
  return true;
}

export function deviceClass(width) {
  if (width < 600) return 's';
  if (width < 1024) return 'm';
  return 'l';
}

export function primaryLang(navLanguage) {
  const p = String(navLanguage || '').split('-')[0].toLowerCase();
  return /^[a-z]{2,3}$/.test(p) ? p : 'und';
}

// Referrer host only; "(internal)" for same-site navigation; "" when none.
export function refDomain(referrer, currentHost, sessionExisted) {
  if (referrer) {
    try {
      const h = new URL(referrer).hostname.toLowerCase();
      if (h === String(currentHost).toLowerCase()) return '(internal)';
      return h.slice(0, 100);
    } catch { return ''; }
  }
  // The site sends no referrer to itself (no-referrer policy), so a page
  // reached with an existing session id in this tab is an internal navigation.
  return sessionExisted ? '(internal)' : '';
}

export function newSid(cryptoObj) {
  const bytes = new Uint8Array(16);
  cryptoObj.getRandomValues(bytes);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Keep only allowlisted properties; null if a required one is missing or invalid.
export function cleanProps(n, p) {
  const spec = EVENTS[n];
  if (!spec) return null;
  const out = {};
  for (const [k, [ok, required]] of Object.entries(spec)) {
    const v = p ? p[k] : undefined;
    if (v === undefined || v === null || v === '') { if (required) return null; continue; }
    if (!ok(v)) { if (required) return null; continue; }
    out[k] = v;
  }
  return out;
}

export function validatePayload(o) {
  if (!o || typeof o !== 'object') return false;
  const keys = Object.keys(o).sort().join(',');
  if (keys !== 'bl,dc,lang,n,p,ref,seq,sid,v') return false;
  if (o.v !== SCHEMA_VERSION || !EVENTS[o.n]) return false;
  if (!/^[A-Za-z0-9_-]{22}$/.test(o.sid)) return false;
  if (!Number.isInteger(o.seq) || o.seq < 0 || o.seq > MAX_SEQ) return false;
  if (!LANG.test(o.lang) || !/^[a-z]{2,3}$/.test(o.bl) || !['s', 'm', 'l'].includes(o.dc)) return false;
  if (typeof o.ref !== 'string' || o.ref.length > 100) return false;
  if (o.ref !== '' && o.ref !== '(internal)' && !/^[a-z0-9.-]+$/.test(o.ref)) return false;
  const clean = cleanProps(o.n, o.p);
  if (!clean || Object.keys(clean).length !== Object.keys(o.p || {}).length) return false;
  return new TextEncoder().encode(JSON.stringify(o)).length <= MAX_BYTES;
}

// env: {collectorUrl, consentMode, lang, nav, storage, session, crypto, width, referrer, host, beacon}
export function createClient(env) {
  let sessionExisted = null;
  const sentSections = new Set();

  function session() {
    const s = env.session;
    let sid = s.getItem('sid');
    if (sessionExisted === null) sessionExisted = !!sid;
    if (!sid || !/^[A-Za-z0-9_-]{22}$/.test(sid)) { sid = newSid(env.crypto); s.setItem('sid', sid); s.setItem('seq', '0'); }
    const seq = parseInt(s.getItem('seq') || '0', 10) || 0;
    return { sid, seq };
  }

  function track(n, p) {
    if (!shouldSend(env)) return null;
    const props = cleanProps(n, p);
    if (!props) return null;
    let st;
    try { st = session(); } catch { return null; }
    if (st.seq > MAX_SEQ) return null;
    const payload = {
      v: SCHEMA_VERSION, n, sid: st.sid, seq: st.seq,
      lang: env.lang, bl: primaryLang(env.nav && env.nav.language),
      dc: deviceClass(env.width), ref: refDomain(env.referrer, env.host, sessionExisted), p: props,
    };
    if (!validatePayload(payload)) return null;
    const body = JSON.stringify(payload);
    const ok = env.beacon(`${env.collectorUrl.replace(/\/+$/, '')}/e`, body);
    if (ok !== false) { try { env.session.setItem('seq', String(st.seq + 1)); } catch { /* ignore */ } }
    return payload;
  }

  function sectionView(section, jid) {
    if (sentSections.has(section)) return null;
    const r = track('section_view', { section, jurisdiction_id: jid });
    if (r) sentSections.add(section);
    return r;
  }

  return { track, sectionView };
}

function storageOf(w, name) {
  try { return w[name]; } catch { return null; }
}

// Build a client from the live page. Returns null when no collector is configured.
export function clientFromDocument(w = globalThis) {
  const doc = w.document;
  if (!doc || !doc.body) return null;
  const collectorUrl = doc.body.getAttribute('data-collector') || '';
  if (!collectorUrl) return null;
  return createClient({
    collectorUrl,
    consentMode: doc.body.getAttribute('data-consent') || 'none',
    lang: doc.body.getAttribute('data-lang') || 'en',
    nav: w.navigator,
    storage: storageOf(w, 'localStorage'),
    session: storageOf(w, 'sessionStorage'),
    crypto: w.crypto,
    width: w.innerWidth || 0,
    referrer: doc.referrer,
    host: w.location.hostname,
    beacon: (url, body) => w.navigator.sendBeacon && w.navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' })),
  });
}

function init(w) {
  const client = clientFromDocument(w);
  if (!client) return;
  const doc = w.document;
  const pageType = doc.body.getAttribute('data-page-type');
  const jid = doc.body.getAttribute('data-jid') || undefined;
  if (PAGE_TYPES.includes(pageType)) client.track('page_view', { page_type: pageType, jurisdiction_id: jid });
  // In opt-in mode, a page view is recorded once consent is given on this page.
  doc.addEventListener('stats-consent', () => {
    if (PAGE_TYPES.includes(pageType)) client.track('page_view', { page_type: pageType, jurisdiction_id: jid });
  });

  doc.addEventListener('click', (ev) => {
    const a = ev.target && ev.target.closest ? ev.target.closest('a') : null;
    if (!a) return;
    if (a.hasAttribute('data-lang-switch')) {
      client.track('lang_select', { from: doc.body.getAttribute('data-lang'), to: a.getAttribute('data-lang-switch'), method: 'switcher' });
    } else if (a.hasAttribute('data-cal-action') && jid) {
      client.track('calendar_action', { jurisdiction_id: jid, action: a.getAttribute('data-cal-action') });
    } else if (a.hasAttribute('data-link-kind')) {
      client.track('outbound_click', { link_kind: a.getAttribute('data-link-kind'), jurisdiction_id: jid, source_id: a.getAttribute('data-source-id') || undefined });
    }
  }, true);

  if (pageType === 'jurisdiction' && 'IntersectionObserver' in w) {
    const io = new w.IntersectionObserver((entries) => {
      for (const e of entries) {
        const vh = (e.rootBounds && e.rootBounds.height) || w.innerHeight || 1;
        if (e.isIntersecting && (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= vh * 0.5)) {
          client.sectionView(e.target.id, jid);
          io.unobserve(e.target);
        }
      }
    }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    for (const id of SECTIONS) { const el = doc.getElementById(id); if (el) io.observe(el); }
  }
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init(window));
  else init(window);
}
