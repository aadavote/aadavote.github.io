// Privacy scan over the whole repository (plan section 15).
// Generic patterns only. Extra forbidden strings come from the PRIVACY_DENYLIST
// environment variable (comma-separated, never committed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT } from './helpers.mjs';

const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', '__pycache__', '.venv', 'venv', '.claude', '.pytest_cache', '.mypy_cache']);
const BINARY = /\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|pyc|woff2?|ttf|otf|sqlite|db)$/i;
const MAX_BYTES = 20 * 1024 * 1024;

// Patterns are assembled from fragments so this file does not match itself.
const SYNC_DIRS = [['One', 'Drive'], ['Drop', 'box'], ['Google', ' Drive'], ['i', 'Cloud Drive'], ['Box', ' Sync']].map((p) => p.join(''));
const PATTERNS = [
  { name: 'Windows user path', re: new RegExp('\\b[A-Za-z]:[\\\\/]+(Users|Documents and Settings)[\\\\/]+[^\\\\/\\s]+', 'i') },
  // The lookbehind skips URL paths such as https://host/home/page, where a host
  // or path character comes right before the slash. A real local path starts
  // after a space, a quote, a colon or another slash.
  { name: 'macOS user path', re: new RegExp('(?<![A-Za-z0-9._~%-])/' + 'Users/[A-Za-z0-9._-]+') },
  { name: 'Linux home path', re: new RegExp('(?<![A-Za-z0-9._~%-])/' + 'home/(?!runner\\b)[a-z0-9._-]+', 'i') },
  { name: 'sync folder name', re: new RegExp(SYNC_DIRS.map((s) => s.replace(/ /g, '\\s?')).join('|'), 'i') },
];
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const ALLOWED_EMAIL = [/^noreply@/i, /@users\.noreply\.github\.com$/i, /@example\.(com|org|net)$/i, /^git@github\.com$/i];

function files(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) out.push(...files(join(dir, e.name))); continue; }
    const p = join(dir, e.name);
    if (BINARY.test(e.name) || statSync(p).size > MAX_BYTES) continue;
    out.push(p);
  }
  return out;
}

export function scanText(text, denylist = []) {
  const hits = [];
  for (const { name, re } of PATTERNS) {
    const m = re.exec(text);
    if (m) hits.push(`${name}: ${m[0].slice(0, 40)}`);
  }
  for (const m of text.matchAll(EMAIL)) {
    if (!ALLOWED_EMAIL.some((a) => a.test(m[0]))) hits.push(`email address: ${m[0]}`);
  }
  const lower = text.toLowerCase();
  for (const word of denylist) if (word && lower.includes(word.toLowerCase())) hits.push('PRIVACY_DENYLIST entry');
  return hits;
}

test('the scanner catches the generic patterns', () => {
  const sample = [
    'C:' + '\\Users\\someone\\x', '/' + 'Users/someone/x', '/' + 'home/someone/x', 'One' + 'Drive - Org', 'person' + '@' + 'university.edu',
  ];
  for (const s of sample) assert.ok(scanText(s).length, s);
  assert.deepEqual(scanText('/home/runner/work and noreply@anthropic.com and a@example.org'), []);
  assert.deepEqual(scanText('https://www.example.gov/home/voting and https://example.gov/Home/Index?x=1'), []);
  assert.ok(scanText('file://' + '/' + 'home/someone/x').length);
  assert.ok(scanText('"/' + 'home/someone"').length);
  assert.deepEqual(scanText('Plain text', ['secret-word']), []);
  assert.equal(scanText('has Secret-Word inside', ['secret-word']).length, 1);
});

test('no project file contains personal paths, email addresses or denylisted words', () => {
  const deny = (process.env.PRIVACY_DENYLIST || '').split(',').map((s) => s.trim()).filter(Boolean);
  const problems = [];
  for (const f of files(ROOT)) {
    let text;
    try { text = readFileSync(f, 'utf8'); } catch { continue; }
    for (const h of scanText(text, deny)) problems.push(`${relative(ROOT, f).split(/[\\/]/).join('/')}: ${h}`);
  }
  assert.deepEqual(problems, []);
});

test('no node_modules directory and no npm dependencies', () => {
  assert.throws(() => statSync(join(ROOT, 'node_modules')));
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  for (const k of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'bundledDependencies']) {
    assert.ok(!pkg[k] || Object.keys(pkg[k]).length === 0, k);
  }
});
