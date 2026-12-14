// Shared test helpers: fixture builds go to the OS temp directory.
import { mkdtempSync, readdirSync, readFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../build/build.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const FIXTURES = join(ROOT, 'tests', 'fixtures', 'data');
// 2026-12-13T00:00:00Z
export const EPOCH = '1797120000';

const cache = new Map();
const made = [];

// Fixture builds start from an empty base_url and repo_url (the shipped
// config/site.json has the public defaults), so each test sets what it needs
// through the environment, as the workflows do. Pass opts.siteOverrides = {}
// to build with config/site.json as it is.
export const NO_SITE_URLS = { base_url: '', repo_url: '' };

export function fixtureBuild(env = {}, opts = {}) {
  const key = JSON.stringify([env, opts]);
  if (cache.has(key)) return cache.get(key);
  const out = mkdtempSync(join(tmpdir(), 'da-guide-test-'));
  made.push(out);
  const res = build({ out, data: FIXTURES, siteOverrides: NO_SITE_URLS, ...opts }, { SOURCE_DATE_EPOCH: EPOCH, ...env });
  cache.set(key, res);
  return res;
}

export function read(out, rel) {
  return readFileSync(join(out, rel), 'utf8');
}

export function walk(dir, filter = () => true) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, filter));
    else if (filter(p)) out.push(p);
  }
  return out;
}

export function rel(base, p) {
  return relative(base, p).split(/[\/]/).join('/');
}

export function decodeEntities(s) {
  return s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

process.on('exit', () => {
  for (const d of made) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ignore */ } }
});

export { statSync };
