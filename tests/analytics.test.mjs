import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import {
  shouldSend, createClient, validatePayload, cleanProps, deviceClass, primaryLang, refDomain, newSid, EVENTS,
} from '../src/assets/analytics.js';
import { mapLang, pickLang } from '../src/assets/lang-redirect.js';
import { calendarLinks, rowMatches, statsEnabled, setStats, showNotice } from '../src/assets/site.js';

class Store {
  constructor(init = {}) { this.m = new Map(Object.entries(init)); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

function env(over = {}) {
  const sent = [];
  const e = {
    collectorUrl: 'https://stats.example.org/', consentMode: 'none', lang: 'zh-hans',
    nav: { language: 'zh-CN', globalPrivacyControl: false, doNotTrack: null, webdriver: false },
    storage: new Store(), session: new Store(), crypto: webcrypto, width: 500,
    referrer: 'https://www.google.com/search?q=secret', host: 'guide.example.org',
    beacon: (url, body) => { sent.push({ url, body }); return true; },
    ...over,
  };
  return { e, sent };
}

const pv = { page_type: 'jurisdiction', jurisdiction_id: 'xx-alpha' };

test('nothing is sent when collector_url is empty', () => {
  const { e, sent } = env({ collectorUrl: '' });
  const c = createClient(e);
  assert.equal(c.track('page_view', pv), null);
  assert.equal(c.sectionView('votes', 'xx-alpha'), null);
  assert.equal(sent.length, 0);
  assert.equal(e.session.getItem('sid'), null, 'no session id is created');
});

test('Global Privacy Control, Do Not Track, opt-out and webdriver block sending', () => {
  for (const nav of [{ globalPrivacyControl: true }, { doNotTrack: '1' }, { webdriver: true }]) {
    const { e, sent } = env({ nav: { language: 'en', ...nav } });
    createClient(e).track('page_view', pv);
    assert.equal(sent.length, 0, JSON.stringify(nav));
  }
  const { e, sent } = env({ storage: new Store({ stats_optout: '1' }) });
  createClient(e).track('page_view', pv);
  assert.equal(sent.length, 0);
});

test('opt-in mode sends nothing before consent and sends after it', () => {
  const { e, sent } = env({ consentMode: 'opt-in' });
  const c = createClient(e);
  c.track('page_view', pv);
  assert.equal(sent.length, 0);
  e.storage.setItem('stats_optin', '1');
  c.track('page_view', pv);
  assert.equal(sent.length, 1);
});

test('notice and none modes send without a click', () => {
  for (const mode of ['none', 'notice']) {
    const { e, sent } = env({ consentMode: mode });
    createClient(e).track('page_view', pv);
    assert.equal(sent.length, 1, mode);
  }
});

test('send conditions are checked in order', () => {
  const calls = [];
  const storage = { getItem: (k) => { calls.push(k); return null; } };
  assert.equal(shouldSend({ collectorUrl: '', consentMode: 'opt-in', nav: {}, storage }), false);
  assert.deepEqual(calls, [], 'storage untouched when collector is empty');
  assert.equal(shouldSend({ collectorUrl: 'x', consentMode: 'opt-in', nav: { doNotTrack: '1' }, storage }), false);
  assert.deepEqual(calls, [], 'storage untouched under DNT');
  shouldSend({ collectorUrl: 'x', consentMode: 'opt-in', nav: {}, storage });
  assert.deepEqual(calls, ['stats_optout', 'stats_optin']);
});

test('payload matches the 12.3 allowlist and is sent as text/plain beacon to /e', () => {
  const { e, sent } = env();
  const c = createClient(e);
  const p = c.track('page_view', { ...pv, extra: 'dropped', email: 'a@b.c' });
  assert.equal(sent[0].url, 'https://stats.example.org/e');
  const body = JSON.parse(sent[0].body);
  assert.deepEqual(body, p);
  assert.deepEqual(Object.keys(body).sort(), ['bl', 'dc', 'lang', 'n', 'p', 'ref', 'seq', 'sid', 'v']);
  assert.equal(body.v, 1);
  assert.equal(body.n, 'page_view');
  assert.match(body.sid, /^[A-Za-z0-9_-]{22}$/);
  assert.equal(body.seq, 0);
  assert.equal(body.lang, 'zh-hans');
  assert.equal(body.bl, 'zh');
  assert.equal(body.dc, 's');
  assert.equal(body.ref, 'www.google.com', 'host only, no path or query');
  assert.deepEqual(body.p, pv);
  assert.ok(validatePayload(body));
  assert.ok(Buffer.byteLength(sent[0].body) <= 2048);
  // Session id and sequence live in sessionStorage and increase per event.
  c.track('outbound_click', { link_kind: 'register', jurisdiction_id: 'xx-alpha' });
  const b2 = JSON.parse(sent[1].body);
  assert.equal(b2.sid, body.sid);
  assert.equal(b2.seq, 1);
  assert.equal(e.session.getItem('seq'), '2');
  assert.equal(b2.ref, 'www.google.com', 'events on one page share its referrer');
  // The next page in the same tab gets no referrer (no-referrer policy) but has a session.
  const next = createClient({ ...e, referrer: '' });
  next.track('page_view', { page_type: 'home' });
  const b3 = JSON.parse(sent[2].body);
  assert.equal(b3.ref, '(internal)');
  assert.equal(b3.seq, 2);
});

test('every event type validates; invalid values and unknown events are refused', () => {
  const { e, sent } = env();
  const c = createClient(e);
  assert.ok(c.track('lang_select', { from: 'en', to: 'zh-hant', method: 'switcher' }));
  assert.ok(c.track('calendar_action', { jurisdiction_id: 'xx-alpha', action: 'google' }));
  assert.ok(c.track('outbound_click', { link_kind: 'source', source_id: 'el-s1' }));
  assert.ok(c.track('section_view', { section: 'votes' }));
  assert.equal(c.track('page_view', { page_type: 'search' }), null);
  assert.equal(c.track('calendar_action', { jurisdiction_id: 'Not An Id', action: 'google' }), null);
  assert.equal(c.track('free_text', { q: 'anything' }), null);
  assert.equal(c.track('outbound_click', { link_kind: 'register', url: 'https://x.example/' }).p.url, undefined);
  for (const s of sent) assert.ok(validatePayload(JSON.parse(s.body)));
  assert.deepEqual(Object.keys(EVENTS).sort(), ['calendar_action', 'lang_select', 'outbound_click', 'page_view', 'section_view', 'survey_click']);
  assert.deepEqual(cleanProps('outbound_click', { link_kind: 'source', source_id: 'BAD ID!' }), { link_kind: 'source' });
});

test('section views are sent at most once per section per page view', () => {
  const { e, sent } = env();
  const c = createClient(e);
  c.sectionView('votes', 'xx-alpha');
  c.sectionView('votes', 'xx-alpha');
  c.sectionView('dates', 'xx-alpha');
  assert.equal(sent.length, 2);
});

test('sequence stops at 500', () => {
  const { e, sent } = env({ session: new Store({ sid: 'A'.repeat(22), seq: '501' }) });
  createClient(e).track('page_view', pv);
  assert.equal(sent.length, 0);
});

test('helpers: device class, browser language, referrer, session id', () => {
  assert.equal(deviceClass(599), 's');
  assert.equal(deviceClass(600), 'm');
  assert.equal(deviceClass(1023), 'm');
  assert.equal(deviceClass(1024), 'l');
  assert.equal(primaryLang('pt-BR'), 'pt');
  assert.equal(primaryLang(''), 'und');
  assert.equal(refDomain('', 'h', false), '');
  assert.equal(refDomain('https://h/x', 'h', false), '(internal)');
  assert.equal(refDomain('not a url', 'h', false), '');
  assert.match(newSid(webcrypto), /^[A-Za-z0-9_-]{22}$/);
});

test('root redirect language mapping (plan 9.1)', () => {
  // The 16 first-round codes plus the six round-two codes, whether or not they are configured yet.
  const sup = ['en', 'es', 'zh-hans', 'zh-hant', 'ko', 'ja', 'vi', 'fil', 'ilo', 'hmn', 'km', 'th', 'hi', 'bn', 'pa', 'gu', 'te', 'ta', 'ur', 'ar', 'fa', 'pt-br'];
  assert.equal(mapLang('zh-TW', sup), 'zh-hant');
  assert.equal(mapLang('zh-HK', sup), 'zh-hant');
  assert.equal(mapLang('zh-MO', sup), 'zh-hant');
  assert.equal(mapLang('zh-Hant-US', sup), 'zh-hant');
  assert.equal(mapLang('zh-CN', sup), 'zh-hans');
  assert.equal(mapLang('zh', sup), 'zh-hans');
  assert.equal(mapLang('zh-Hans-HK', sup), 'zh-hans');
  assert.equal(mapLang('tl', sup), 'fil');
  assert.equal(mapLang('fil-PH', sup), 'fil');
  assert.equal(mapLang('pt-PT', sup), 'pt-br');
  assert.equal(mapLang('pt', sup), 'pt-br');
  assert.equal(mapLang('es-MX', sup), 'es');
  assert.equal(mapLang('ur-PK', sup), 'ur');
  assert.equal(mapLang('de-DE', sup), null);
  assert.deepEqual(pickLang('ko', ['es'], sup), { code: 'ko', method: 'stored' });
  assert.deepEqual(pickLang('xx', ['de', 'vi-VN'], sup), { code: 'vi', method: 'browser_default' });
  assert.deepEqual(pickLang(null, ['de'], sup), { code: 'en', method: 'browser_default' });
});

test('calendar link formats', () => {
  const l = calendarLinks('../../../cal/en/xx-alpha.ics', 'https://guide.example.org/sub/en/j/xx-alpha/', 'DA, Alpha: dates');
  assert.equal(l.download, 'https://guide.example.org/sub/cal/en/xx-alpha.ics');
  assert.equal(l.apple, 'webcal://guide.example.org/sub/cal/en/xx-alpha.ics');
  assert.equal(l.google, `https://calendar.google.com/calendar/render?cid=${encodeURIComponent('webcal://guide.example.org/sub/cal/en/xx-alpha.ics')}`);
  assert.equal(l.outlook, `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent('https://guide.example.org/sub/cal/en/xx-alpha.ics')}&name=${encodeURIComponent('DA, Alpha: dates')}`);
});

test('places filter and statistics preference helpers', () => {
  const row = { state: 'XX', status: 'pending', band: 'na', name: 'foxtrot county foxtrot city' };
  assert.ok(rowMatches(row, {}));
  assert.ok(rowMatches(row, { text: ' Foxtrot ', state: 'XX' }));
  assert.ok(!rowMatches(row, { status: 'full' }));
  assert.ok(!rowMatches(row, { text: 'alpha' }));
  const s = new Store();
  assert.equal(statsEnabled(s, 'none'), true);
  assert.equal(statsEnabled(s, 'opt-in'), false);
  setStats(s, false, 'none');
  assert.equal(s.getItem('stats_optout'), '1');
  assert.equal(statsEnabled(s, 'none'), false);
  setStats(s, true, 'opt-in');
  assert.equal(s.getItem('stats_optout'), null);
  assert.equal(s.getItem('stats_optin'), '1');
  assert.equal(showNotice(new Store(), 'none', {}), false);
  assert.equal(showNotice(new Store(), 'notice', {}), true);
  assert.equal(showNotice(new Store({ stats_notice_seen: '1' }), 'notice', {}), false);
  assert.equal(showNotice(new Store(), 'opt-in', { globalPrivacyControl: true }), false);
});
