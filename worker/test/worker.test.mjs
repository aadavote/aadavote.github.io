import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { retentionCutoff, isBotUserAgent, validateEvent, toCsv, EVENT_COLUMNS } from '../src/index.js';
import { createFakeD1 } from './fake-d1.mjs';

const ORIGIN = 'https://guide.example.org';
const TOKEN = 'test-export-token-0123456789abcdef';
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';

function makeEnv(overrides = {}) {
  return {
    DB: createFakeD1(),
    ALLOWED_ORIGINS: `${ORIGIN}, https://other.example.net`,
    RETENTION_MONTHS: '24',
    MIN_CELL: '10',
    EXPORT_TOKEN: TOKEN,
    ...overrides,
  };
}

function validEvent(overrides = {}) {
  return {
    v: 1,
    n: 'page_view',
    sid: 'k3J9x0aQ2mVb7LrT5yWc1g',
    seq: 0,
    lang: 'zh-hans',
    bl: 'zh',
    dc: 's',
    ref: 'google.com',
    p: { page_type: 'jurisdiction', jurisdiction_id: 'ca-santa-clara' },
    ...overrides,
  };
}

const FULL_CF = {
  country: 'US',
  regionCode: 'CA',
  city: 'San Jose',
  postalCode: '95110',
  latitude: '37.33',
  longitude: '-121.89',
  timezone: 'America/Los_Angeles',
  asn: 12345,
  asOrganization: 'Example ISP',
  metroCode: '807',
};

function collect(body, { headers = {}, cf = FULL_CF, method = 'POST' } = {}) {
  const init = {
    method,
    headers: {
      'Content-Type': 'text/plain;charset=UTF-8',
      Origin: ORIGIN,
      'User-Agent': BROWSER_UA,
      ...headers,
    },
  };
  if (method === 'POST') init.body = typeof body === 'string' ? body : JSON.stringify(body);
  const req = new Request('https://collector.example.workers.dev/e', init);
  Object.defineProperty(req, 'cf', { value: cf });
  return req;
}

function get(path, token) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  return new Request(`https://collector.example.workers.dev${path}`, { headers });
}

test('valid event is stored with an hour-truncated timestamp and only country, region, city', async () => {
  const env = makeEnv();
  const before = new Date().toISOString().slice(0, 13);
  const res = await worker.fetch(collect(validEvent()), env);
  const after = new Date().toISOString().slice(0, 13);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  const rows = env.DB.rows();
  assert.equal(rows.length, 1);
  const row = rows[0];
  assert.match(row.ts_hour, /^\d{4}-\d{2}-\d{2}T\d{2}$/);
  assert.ok(row.ts_hour === before || row.ts_hour === after);
  assert.equal(row.n, 'page_view');
  assert.equal(row.page_type, 'jurisdiction');
  assert.equal(row.jurisdiction_id, 'ca-santa-clara');
  assert.equal(row.country, 'US');
  assert.equal(row.region, 'CA');
  assert.equal(row.city, 'San Jose');
  const stored = JSON.stringify(row);
  for (const forbidden of ['95110', '37.33', '-121.89', 'America/Los_Angeles', '12345', 'Example ISP']) {
    assert.ok(!stored.includes(forbidden), `row must not contain ${forbidden}`);
  }
});

test('every allow-listed event type is accepted', async () => {
  const env = makeEnv();
  const events = [
    validEvent({ n: 'lang_select', seq: 1, p: { from: 'en', to: 'pt-br', method: 'switcher' } }),
    validEvent({ n: 'calendar_action', seq: 2, p: { jurisdiction_id: 'va-fairfax', action: 'apple' } }),
    validEvent({ n: 'outbound_click', seq: 3, p: { link_kind: 'source', jurisdiction_id: 'ny-queens', source_id: 's3' } }),
    validEvent({ n: 'section_view', seq: 4, p: { section: 'how_to_vote' } }),
    validEvent({ n: 'survey_click', seq: 5, p: {} }),
    validEvent({ n: 'page_view', seq: 6, ref: '(internal)', p: { page_type: 'home' } }),
    validEvent({ n: 'page_view', seq: 7, ref: '', bl: '', p: { page_type: 'about' } }),
  ];
  for (const e of events) assert.equal((await worker.fetch(collect(e), env)).status, 204);
  const rows = env.DB.rows();
  assert.equal(rows.length, events.length);
  assert.equal(rows[0].from_lang, 'en');
  assert.equal(rows[0].to_lang, 'pt-br');
  assert.equal(rows[2].source_id, 's3');
  assert.equal(rows[6].bl, null);
});

test('unknown event names, unknown property keys, bad ids and malformed payloads are not stored', async () => {
  const env = makeEnv();
  const bad = [
    validEvent({ n: 'search' }),
    validEvent({ p: { page_type: 'home', query: 'free text' } }),
    validEvent({ extra: 'x' }),
    validEvent({ sid: 'short' }),
    validEvent({ sid: 'k3J9x0aQ2mVb7LrT5yWc1g!' }),
    validEvent({ p: { page_type: 'jurisdiction', jurisdiction_id: 'California Santa Clara' } }),
    validEvent({ n: 'outbound_click', p: { link_kind: 'source', source_id: 'https://example.com/x' } }),
    validEvent({ seq: 501 }),
    validEvent({ seq: 1.5 }),
    validEvent({ v: 2 }),
    validEvent({ lang: 'Chinese' }),
    validEvent({ dc: 'xl' }),
    validEvent({ ref: 'https://google.com/search?q=name' }),
    validEvent({ p: { page_type: 'unknown' } }),
    validEvent({ n: 'calendar_action', p: { action: 'google' } }),
    [validEvent()],
  ];
  for (const e of bad) assert.equal((await worker.fetch(collect(e), env)).status, 204);
  assert.equal((await worker.fetch(collect('{not json'), env)).status, 204);
  assert.equal(env.DB.rows().length, 0);
});

test('oversize bodies are not stored', async () => {
  const env = makeEnv();
  const big = validEvent({ ref: 'a'.repeat(3000) });
  assert.equal((await worker.fetch(collect(big), env)).status, 204);
  const padded = JSON.stringify(validEvent()) + ' '.repeat(2100);
  assert.equal((await worker.fetch(collect(padded), env)).status, 204);
  assert.equal(env.DB.rows().length, 0);
});

test('wrong or missing Origin, Sec-GPC: 1 and bot user agents are not stored', async () => {
  const env = makeEnv();
  const cases = [
    collect(validEvent(), { headers: { Origin: 'https://evil.example.com' } }),
    collect(validEvent(), { headers: { Origin: '' } }),
    collect(validEvent(), { headers: { 'Sec-GPC': '1' } }),
    collect(validEvent(), { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' } }),
    collect(validEvent(), { headers: { 'User-Agent': 'Mozilla/5.0 HeadlessChrome/140.0' } }),
    collect(validEvent(), { headers: { 'User-Agent': 'curl/8.5.0' } }),
    collect(validEvent(), { headers: { 'User-Agent': '' } }),
  ];
  for (const req of cases) assert.equal((await worker.fetch(req, env)).status, 204);
  assert.equal(env.DB.rows().length, 0);
  const wrongOrigin = await worker.fetch(collect(validEvent(), { headers: { Origin: 'https://evil.example.com' } }), env);
  assert.equal(wrongOrigin.headers.get('Access-Control-Allow-Origin'), null);
});

test('stored row contains no IP address even when CF-Connecting-IP and X-Forwarded-For are present', async () => {
  const env = makeEnv();
  const ip = '203.0.113.77';
  const req = collect(validEvent(), {
    headers: { 'CF-Connecting-IP': ip, 'X-Forwarded-For': `${ip}, 198.51.100.2`, 'X-Real-IP': ip, 'True-Client-IP': ip },
    cf: { ...FULL_CF, clientIp: ip },
  });
  assert.equal((await worker.fetch(req, env)).status, 204);
  const rows = env.DB.rows();
  assert.equal(rows.length, 1);
  const stored = JSON.stringify(rows[0]);
  assert.ok(!stored.includes('203.0.113'), 'no IP in stored row');
  assert.ok(!stored.includes('198.51.100'), 'no forwarded IP in stored row');
  assert.ok(!EVENT_COLUMNS.some((c) => /ip/i.test(c) && c !== 'ip'), 'no IP-like column');
  const cols = env.DB.db.prepare('PRAGMA table_info(events)').all().map((c) => c.name);
  assert.ok(!cols.some((c) => /(^ip$|_ip$|ip_|postal|zip|lat|lon|timezone|asn)/i.test(c)), `columns: ${cols}`);
});

test('OPTIONS /e returns CORS headers only for allowed origins', async () => {
  const env = makeEnv();
  const ok = await worker.fetch(collect(null, { method: 'OPTIONS' }), env);
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.match(ok.headers.get('Access-Control-Allow-Methods'), /POST/);
  const bad = await worker.fetch(collect(null, { method: 'OPTIONS', headers: { Origin: 'https://evil.example.com' } }), env);
  assert.equal(bad.status, 204);
  assert.equal(bad.headers.get('Access-Control-Allow-Origin'), null);
});

test('GET /health returns ok', async () => {
  const res = await worker.fetch(get('/health'), makeEnv());
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'ok');
});

test('/export returns 401 without the token and CSV with it', async () => {
  const env = makeEnv();
  await worker.fetch(collect(validEvent()), env);
  await worker.fetch(collect(validEvent({ seq: 1, p: { page_type: 'home' }, ref: 'example.com' })), env);
  assert.equal((await worker.fetch(get('/export?table=events'), env)).status, 401);
  assert.equal((await worker.fetch(get('/export?table=events', 'wrong-token-wrong-token'), env)).status, 401);
  const noTokenEnv = makeEnv({ EXPORT_TOKEN: undefined });
  assert.equal((await worker.fetch(get('/export?table=events', 'anything-anything'), noTokenEnv)).status, 401);
  const res = await worker.fetch(get('/export?table=events&from=2000-01-01&to=2999-12-31', TOKEN), env);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('Content-Type'), /text\/csv/);
  const body = await res.text();
  const lines = body.trim().split('\r\n');
  assert.equal(lines[0], EVENT_COLUMNS.join(','));
  assert.equal(lines.length, 3);
  assert.ok(lines[1].includes('ca-santa-clara'));
  const omit = await (await worker.fetch(get('/export?table=events&sid=omit', TOKEN), env)).text();
  assert.ok(!omit.includes('k3J9x0aQ2mVb7LrT5yWc1g'));
  const pseudo = await (await worker.fetch(get('/export?table=events&sid=pseudo', TOKEN), env)).text();
  assert.ok(!pseudo.includes('k3J9x0aQ2mVb7LrT5yWc1g'));
  assert.equal((await worker.fetch(get('/export?table=users', TOKEN), env)).status, 400);
  assert.equal((await worker.fetch(get('/export?from=yesterday', TOKEN), env)).status, 400);
});

test('/export/aggregate suppresses cells below 10 sessions', async () => {
  const env = makeEnv();
  const ts = new Date().toISOString().slice(0, 13);
  const base = { ts_hour: ts, seq: 0, n: 'page_view', lang: 'en', dc: 'l', page_type: 'home', country: 'US', v: 1 };
  for (let i = 0; i < 12; i += 1) env.DB.insertRaw({ ...base, sid: `A${String(i).padStart(21, '0')}`, region: 'CA' });
  for (let i = 0; i < 9; i += 1) env.DB.insertRaw({ ...base, sid: `B${String(i).padStart(21, '0')}`, region: 'NY' });
  // Many events from one session must not lift a cell above the threshold.
  for (let i = 0; i < 30; i += 1) env.DB.insertRaw({ ...base, sid: 'C000000000000000000000', seq: i, region: 'WA' });
  assert.equal((await worker.fetch(get('/export/aggregate?dims=region,lang&n=page_view'), env)).status, 401);
  const res = await worker.fetch(get('/export/aggregate?dims=region,lang&n=page_view', TOKEN), env);
  assert.equal(res.status, 200);
  const lines = (await res.text()).trim().split('\r\n');
  assert.equal(lines[0], 'region,lang,sessions,events,suppressed');
  const byRegion = Object.fromEntries(lines.slice(1).map((l) => [l.split(',')[0], l]));
  assert.equal(byRegion.CA, 'CA,en,12,12,0');
  assert.equal(byRegion.NY, 'NY,en,,,1');
  assert.equal(byRegion.WA, 'WA,en,,,1');
  assert.equal((await worker.fetch(get('/export/aggregate?dims=ip', TOKEN), env)).status, 400);
  assert.equal((await worker.fetch(get('/export/aggregate?dims=region&n=bogus', TOKEN), env)).status, 400);
});

test('scheduled handler deletes rows older than the retention period', async () => {
  const env = makeEnv({ RETENTION_MONTHS: '24' });
  const now = new Date(Date.UTC(2026, 11, 13, 4, 37));
  const base = { sid: 'D000000000000000000000', seq: 0, n: 'page_view', v: 1 };
  env.DB.insertRaw({ ...base, ts_hour: '2024-12-12T23' }); // older than 24 months
  env.DB.insertRaw({ ...base, ts_hour: '2023-01-01T00' }); // much older
  env.DB.insertRaw({ ...base, ts_hour: '2024-12-13T05' }); // inside the window
  env.DB.insertRaw({ ...base, ts_hour: '2026-12-13T03' }); // recent
  await worker.scheduled({ scheduledTime: now.getTime(), cron: '37 4 * * *' }, env, { waitUntil() {} });
  const left = env.DB.rows().map((r) => r.ts_hour);
  assert.deepEqual(left, ['2024-12-13T05', '2026-12-13T03']);
});

test('retention cutoff handles month ends', () => {
  assert.equal(retentionCutoff(new Date(Date.UTC(2026, 11, 13, 4)), 24), '2024-12-13T04');
  assert.equal(retentionCutoff(new Date(Date.UTC(2026, 2, 31, 0)), 1), '2026-02-28T00');
  assert.equal(retentionCutoff(new Date(Date.UTC(2026, 0, 15, 10)), 6), '2025-07-15T10');
});

test('bot detection keeps ordinary browsers', () => {
  assert.equal(isBotUserAgent(BROWSER_UA), false);
  assert.equal(isBotUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'), false);
  assert.equal(isBotUserAgent('Mozilla/5.0 (compatible; bingbot/2.0)'), true);
  assert.equal(isBotUserAgent(undefined), true);
});

test('validateEvent ignores nothing silently: survey_click with properties is rejected', () => {
  assert.equal(validateEvent(validEvent({ n: 'survey_click', p: { url: 'x' } })), null);
  assert.ok(validateEvent(validEvent({ n: 'survey_click', p: {} })));
});

test('CSV output escapes quotes, commas and spreadsheet formulas', () => {
  const csv = toCsv(['a', 'b', 'c'], [{ a: 'x,y', b: 'say "hi"', c: '=SUM(A1)' }]);
  assert.equal(csv, 'a,b,c\r\n"x,y","say ""hi""",\'=SUM(A1)\r\n');
});
