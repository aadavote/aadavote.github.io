// First-party, anonymous analytics collector for the voter guide (plan section 12).
//
// Dependency-free ES module for Cloudflare Workers with a D1 binding named DB.
// Privacy rules enforced here:
//   - The IP address is never read. Location comes only from request.cf
//     (country, regionCode, city). Postal code, coordinates, timezone and ASN
//     are never read or stored.
//   - Timestamps are truncated to the hour (UTC).
//   - Only allow-listed event names, property keys and values are stored.
//     Free text is rejected.
//   - Nothing is logged.
//   - Accepted and dropped events both get 204, so the response reveals nothing.

const MAX_BODY_BYTES = 2048;

const RE_SID = /^[A-Za-z0-9_-]{22}$/;
const RE_LANG = /^[a-z]{2,3}(-[a-z]{2,4})?$/;
const RE_BL = /^[a-z]{2,3}$/;
const RE_JURISDICTION = /^[a-z]{2}-[a-z0-9-]{1,40}$/;
const RE_SOURCE_ID = /^[a-z0-9_-]{1,40}$/;
const RE_HOSTNAME = /^(?=.{1,100}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;
const RE_DATE = /^\d{4}-\d{2}-\d{2}$/;

const PAGE_TYPES = ['home', 'places', 'jurisdiction', 'methodology', 'privacy', 'about', 'not_covered', 'not_found'];
const LANG_METHODS = ['switcher', 'browser_default', 'stored'];
const CAL_ACTIONS = ['google', 'apple', 'outlook', 'download'];
const LINK_KINDS = [
  'election_office', 'register', 'check_registration', 'polling_place', 'mail_ballot', 'early_voting',
  'language_assistance', 'results', 'state_office', 'source', 'campaign_site', 'report_issue',
];
const SECTIONS = ['overview', 'dates', 'how_to_vote', 'calendar', 'votes', 'candidates', 'index', 'sources'];

const enumRule = (values) => (x) => typeof x === 'string' && values.includes(x);
const regexRule = (re) => (x) => typeof x === 'string' && re.test(x);

// Per-event property allowlist: key -> [required, validator, column].
const EVENTS = {
  page_view: {
    page_type: [true, enumRule(PAGE_TYPES), 'page_type'],
    jurisdiction_id: [false, regexRule(RE_JURISDICTION), 'jurisdiction_id'],
  },
  lang_select: {
    from: [true, regexRule(RE_LANG), 'from_lang'],
    to: [true, regexRule(RE_LANG), 'to_lang'],
    method: [true, enumRule(LANG_METHODS), 'method'],
  },
  calendar_action: {
    jurisdiction_id: [true, regexRule(RE_JURISDICTION), 'jurisdiction_id'],
    action: [true, enumRule(CAL_ACTIONS), 'action'],
  },
  outbound_click: {
    link_kind: [true, enumRule(LINK_KINDS), 'link_kind'],
    jurisdiction_id: [false, regexRule(RE_JURISDICTION), 'jurisdiction_id'],
    source_id: [false, regexRule(RE_SOURCE_ID), 'source_id'],
  },
  section_view: {
    section: [true, enumRule(SECTIONS), 'section'],
    jurisdiction_id: [false, regexRule(RE_JURISDICTION), 'jurisdiction_id'],
  },
  survey_click: {},
};

const TOP_LEVEL_KEYS = new Set(['v', 'n', 'sid', 'seq', 'lang', 'bl', 'dc', 'ref', 'p']);

// Columns of the events table, in export order. There is no IP column.
export const EVENT_COLUMNS = [
  'id', 'ts_hour', 'sid', 'seq', 'n', 'lang', 'bl', 'dc', 'ref', 'page_type', 'jurisdiction_id',
  'from_lang', 'to_lang', 'method', 'action', 'link_kind', 'source_id', 'section',
  'country', 'region', 'city', 'v',
];

// Dimensions allowed in /export/aggregate, mapped to SQL expressions.
const AGG_DIMS = {
  date: 'substr(ts_hour, 1, 10)',
  month: 'substr(ts_hour, 1, 7)',
  n: 'n',
  lang: 'lang',
  bl: 'bl',
  dc: 'dc',
  ref: 'ref',
  page_type: 'page_type',
  jurisdiction_id: 'jurisdiction_id',
  from_lang: 'from_lang',
  to_lang: 'to_lang',
  method: 'method',
  action: 'action',
  link_kind: 'link_kind',
  section: 'section',
  country: 'country',
  region: 'region',
  city: 'city',
};

// Common crawler, preview-bot and headless-browser signatures.
const BOT_UA = /bot\b|bot\/|crawl|spider|slurp|scrape|headless|phantomjs|puppeteer|playwright|selenium|webdriver|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|curl\/|wget\/|python-requests|python-urllib|aiohttp|httpx|go-http-client|okhttp|java\/|libwww|axios\/|node-fetch|undici|facebookexternalhit|embedly|whatsapp\/|skypeuripreview|bingpreview|ia_archiver|archive\.org_bot|semrush|ahrefs|mj12|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot|perplexity|amazonbot|applebot/i;

export function isBotUserAgent(ua) {
  if (typeof ua !== 'string' || ua.trim() === '') return true;
  return BOT_UA.test(ua);
}

function intVar(value, fallback, min, max) {
  const n = Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(n) || n < min || n > max) return fallback;
  return n;
}

export function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, '').toLowerCase())
    .filter(Boolean);
}

function originAllowed(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  const normalized = origin.trim().replace(/\/+$/, '').toLowerCase();
  return allowedOrigins(env).includes(normalized) ? origin : null;
}

function noContent(extraHeaders) {
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store', ...(extraHeaders || {}) } });
}

function text(body, status, extraHeaders) {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...(extraHeaders || {}) },
  });
}

function corsHeaders(origin) {
  return { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
}

// Reads at most `limit` bytes. Returns null when the body is larger.
async function readCapped(request, limit) {
  const declared = request.headers.get('Content-Length');
  if (declared !== null && Number(declared) > limit) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      try { await reader.cancel(); } catch { /* ignore */ }
      return null;
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) { buf.set(c, offset); offset += c.byteLength; }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    return null;
  }
}

function isPlainObject(x) {
  return x !== null && typeof x === 'object' && !Array.isArray(x);
}

// Validates an event payload against the allowlist of plan 12.3.
// Returns a row object (without location and timestamp) or null.
export function validateEvent(payload) {
  if (!isPlainObject(payload)) return null;
  for (const key of Object.keys(payload)) {
    if (!TOP_LEVEL_KEYS.has(key)) return null;
  }
  const { v, n, sid, seq, lang, bl, dc, ref, p } = payload;
  if (v !== 1) return null;
  if (typeof n !== 'string' || !Object.prototype.hasOwnProperty.call(EVENTS, n)) return null;
  if (typeof sid !== 'string' || !RE_SID.test(sid)) return null;
  if (!Number.isInteger(seq) || seq < 0 || seq > 500) return null;
  if (typeof lang !== 'string' || !RE_LANG.test(lang)) return null;
  // bl is optional; an empty string means the browser language was unavailable.
  if (bl !== undefined && bl !== '' && !(typeof bl === 'string' && RE_BL.test(bl))) return null;
  if (!['s', 'm', 'l'].includes(dc)) return null;
  let refValue = null;
  if (ref !== undefined) {
    if (typeof ref !== 'string' || ref.length > 100) return null;
    if (ref === '' || ref === '(internal)') {
      refValue = ref;
    } else {
      const host = ref.toLowerCase();
      if (!RE_HOSTNAME.test(host)) return null;
      refValue = host;
    }
  }
  const props = p === undefined ? {} : p;
  if (!isPlainObject(props)) return null;
  const rules = EVENTS[n];
  for (const key of Object.keys(props)) {
    if (!Object.prototype.hasOwnProperty.call(rules, key)) return null;
  }
  const row = {
    sid, seq, n, lang, bl: bl ? bl : null, dc, ref: refValue, v,
    page_type: null, jurisdiction_id: null, from_lang: null, to_lang: null, method: null,
    action: null, link_kind: null, source_id: null, section: null,
  };
  for (const [key, [required, check, column]] of Object.entries(rules)) {
    const value = props[key];
    if (value === undefined) {
      if (required) return null;
      continue;
    }
    if (!check(value)) return null;
    row[column] = value;
  }
  return row;
}

function cleanLocation(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim();
  if (s === '' || s.length > 100) return null;
  return s;
}

// Reads only country, regionCode and city from request.cf.
export function locationFromCf(cf) {
  if (!cf || typeof cf !== 'object') return { country: null, region: null, city: null };
  return {
    country: cleanLocation(cf.country),
    region: cleanLocation(cf.regionCode),
    city: cleanLocation(cf.city),
  };
}

export function hourStamp(date) {
  return date.toISOString().slice(0, 13); // 'YYYY-MM-DDTHH', UTC
}

const INSERT_SQL = `INSERT INTO events (ts_hour, sid, seq, n, lang, bl, dc, ref, page_type, jurisdiction_id,
  from_lang, to_lang, method, action, link_kind, source_id, section, country, region, city, v)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

async function handleCollect(request, env, now) {
  const origin = originAllowed(request, env);
  if (!origin) return noContent();
  const headers = corsHeaders(origin);
  if (request.headers.get('Sec-GPC') === '1') return noContent(headers);
  if (isBotUserAgent(request.headers.get('User-Agent'))) return noContent(headers);
  const body = await readCapped(request, MAX_BODY_BYTES);
  if (body === null || body === '') return noContent(headers);
  let payload;
  try {
    payload = JSON.parse(body);
  } catch {
    return noContent(headers);
  }
  const row = validateEvent(payload);
  if (!row) return noContent(headers);
  const loc = locationFromCf(request.cf);
  if (!env.DB) return noContent(headers);
  try {
    await env.DB.prepare(INSERT_SQL).bind(
      hourStamp(now), row.sid, row.seq, row.n, row.lang, row.bl, row.dc, row.ref,
      row.page_type, row.jurisdiction_id, row.from_lang, row.to_lang, row.method,
      row.action, row.link_kind, row.source_id, row.section,
      loc.country, loc.region, loc.city, row.v,
    ).run();
  } catch {
    // Write failures (for example the D1 daily quota) are ignored on purpose.
  }
  return noContent(headers);
}

function handlePreflight(request, env) {
  const origin = originAllowed(request, env);
  if (!origin) return noContent();
  return noContent({
    ...corsHeaders(origin),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  });
}

function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  const len = Math.max(x.length, y.length);
  let diff = x.length ^ y.length;
  for (let i = 0; i < len; i += 1) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

function authorized(request, env) {
  const token = typeof env.EXPORT_TOKEN === 'string' ? env.EXPORT_TOKEN : '';
  if (token.length < 16) return false; // unset or too short: export is closed
  const header = request.headers.get('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return false;
  return timingSafeEqual(match[1].trim(), token);
}

function unauthorized() {
  return text('unauthorized\n', 401, { 'WWW-Authenticate': 'Bearer' });
}

function csvCell(value) {
  if (value === null || value === undefined) return '';
  let s = String(value);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(columns, rows) {
  const lines = [columns.join(',')];
  for (const row of rows) lines.push(columns.map((c) => csvCell(row[c])).join(','));
  return `${lines.join('\r\n')}\r\n`;
}

function dateRange(url) {
  const from = url.searchParams.get('from') || '';
  const to = url.searchParams.get('to') || '';
  if (from && !RE_DATE.test(from)) return null;
  if (to && !RE_DATE.test(to)) return null;
  return { from: from || '0000-01-01', to: to || '9999-12-31' };
}

function csvResponse(body, filename, extraHeaders) {
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
      ...(extraHeaders || {}),
    },
  });
}

async function handleExport(request, env, url) {
  if (!authorized(request, env)) return unauthorized();
  const table = url.searchParams.get('table') || 'events';
  if (table !== 'events') return text('unknown table\n', 400);
  const range = dateRange(url);
  if (!range) return text('dates must be YYYY-MM-DD\n', 400);
  const limit = intVar(url.searchParams.get('limit'), 50000, 1, 100000);
  const afterId = intVar(url.searchParams.get('after_id'), 0, 0, Number.MAX_SAFE_INTEGER);
  const sidMode = url.searchParams.get('sid') || 'raw';
  if (!['raw', 'omit', 'pseudo'].includes(sidMode)) return text('sid must be raw, omit or pseudo\n', 400);
  if (!env.DB) return text('database not configured\n', 503);
  const sql = `SELECT ${EVENT_COLUMNS.join(', ')} FROM events
    WHERE ts_hour >= ? AND ts_hour <= ? AND id > ? ORDER BY id LIMIT ?`;
  const res = await env.DB.prepare(sql).bind(range.from, `${range.to}T23`, afterId, limit).all();
  let rows = (res && res.results) || [];
  let columns = EVENT_COLUMNS;
  if (sidMode === 'omit') {
    columns = EVENT_COLUMNS.filter((c) => c !== 'sid');
  } else if (sidMode === 'pseudo') {
    // Replace session ids with numbers that are only meaningful inside this export.
    const map = new Map();
    rows = rows.map((r) => {
      if (!map.has(r.sid)) map.set(r.sid, map.size + 1);
      return { ...r, sid: String(map.get(r.sid)) };
    });
  }
  const headers = {};
  if (rows.length === limit) headers['X-Next-After-Id'] = String(rows[rows.length - 1].id);
  return csvResponse(toCsv(columns, rows), `events_${range.from}_${range.to}.csv`, headers);
}

async function handleAggregate(request, env, url) {
  if (!authorized(request, env)) return unauthorized();
  const range = dateRange(url);
  if (!range) return text('dates must be YYYY-MM-DD\n', 400);
  const dims = (url.searchParams.get('dims') || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (dims.length === 0 || dims.length > 4 || new Set(dims).size !== dims.length) {
    return text('dims: one to four distinct dimensions\n', 400);
  }
  for (const d of dims) {
    if (!Object.prototype.hasOwnProperty.call(AGG_DIMS, d)) return text(`unknown dimension: ${d.slice(0, 40)}\n`, 400);
  }
  const eventName = url.searchParams.get('n') || '';
  if (eventName && !Object.prototype.hasOwnProperty.call(EVENTS, eventName)) return text('unknown event name\n', 400);
  const minCell = intVar(env.MIN_CELL, 10, 1, 1000000);
  if (!env.DB) return text('database not configured\n', 503);
  const select = dims.map((d) => `${AGG_DIMS[d]} AS ${d}`).join(', ');
  const group = dims.map((_, i) => String(i + 1)).join(', ');
  const where = ['ts_hour >= ?', 'ts_hour <= ?'];
  const binds = [range.from, `${range.to}T23`];
  if (eventName) { where.push('n = ?'); binds.push(eventName); }
  const sql = `SELECT ${select}, COUNT(DISTINCT sid) AS sessions, COUNT(*) AS events FROM events
    WHERE ${where.join(' AND ')} GROUP BY ${group} ORDER BY ${group}`;
  const res = await env.DB.prepare(sql).bind(...binds).all();
  const rows = ((res && res.results) || []).map((r) => {
    const out = {};
    for (const d of dims) out[d] = r[d];
    if (Number(r.sessions) < minCell) {
      out.sessions = '';
      out.events = '';
      out.suppressed = 1;
    } else {
      out.sessions = r.sessions;
      out.events = r.events;
      out.suppressed = 0;
    }
    return out;
  });
  return csvResponse(toCsv([...dims, 'sessions', 'events', 'suppressed'], rows), 'aggregate.csv', {
    'X-Min-Cell': String(minCell),
  });
}

// Returns the 'YYYY-MM-DDTHH' cutoff: rows with ts_hour before it are deleted.
export function retentionCutoff(now, months) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, now.getUTCHours()));
  d.setUTCMonth(d.getUTCMonth() - months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(now.getUTCDate(), lastDay));
  return hourStamp(d);
}

export async function purgeOldRows(env, now) {
  if (!env.DB) return 0;
  const months = intVar(env.RETENTION_MONTHS, 24, 1, 600);
  const cutoff = retentionCutoff(now, months);
  let total = 0;
  for (let i = 0; i < 100; i += 1) {
    const res = await env.DB.prepare(
      'DELETE FROM events WHERE id IN (SELECT id FROM events WHERE ts_hour < ? LIMIT 10000)',
    ).bind(cutoff).run();
    const changes = Number((res && res.meta && res.meta.changes) || 0);
    total += changes;
    if (changes < 10000) break;
  }
  return total;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method.toUpperCase();
    try {
      if (path === '/e') {
        if (method === 'POST') return await handleCollect(request, env, new Date());
        if (method === 'OPTIONS') return handlePreflight(request, env);
        return text('method not allowed\n', 405, { Allow: 'POST, OPTIONS' });
      }
      if (path === '/health' && (method === 'GET' || method === 'HEAD')) return text('ok', 200);
      if (path === '/export' && method === 'GET') return await handleExport(request, env, url);
      if (path === '/export/aggregate' && method === 'GET') return await handleAggregate(request, env, url);
      return text('not found\n', 404);
    } catch {
      if (path === '/e') return noContent();
      return text('error\n', 500);
    }
  },

  async scheduled(controller, env, ctx) {
    const when = controller && controller.scheduledTime ? new Date(controller.scheduledTime) : new Date();
    const job = purgeOldRows(env, when);
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(job);
    await job;
  },
};
