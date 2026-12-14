import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildConfig } from '../ci-config.mjs';

const base = readFileSync(fileURLToPath(new URL('../wrangler.toml', import.meta.url)), 'utf8');

test('committed wrangler.toml has no account or database id', () => {
  assert.ok(!/account_id|database_id|\[\[d1_databases\]\]/.test(base));
  assert.match(base, /^ALLOWED_ORIGINS = ""$/m);
  assert.match(base, /\[observability\]\s*\nenabled = false/);
});

test('deployment config fills vars and appends the D1 binding', () => {
  const out = buildConfig(base, {
    D1_DATABASE_NAME: 'da-guide-analytics',
    D1_DATABASE_ID: '0123abcd-0000-4000-8000-0123456789ab',
    ALLOWED_ORIGINS: 'https://example-owner.github.io',
    RETENTION_MONTHS: '12',
    MIN_CELL: '10',
  });
  assert.match(out, /^ALLOWED_ORIGINS = "https:\/\/example-owner\.github\.io"$/m);
  assert.match(out, /^RETENTION_MONTHS = "12"$/m);
  assert.match(out, /\[\[d1_databases\]\]\nbinding = "DB"\ndatabase_name = "da-guide-analytics"\ndatabase_id = "0123abcd-0000-4000-8000-0123456789ab"\n$/);
});

test('deployment config rejects bad input', () => {
  const ok = { D1_DATABASE_NAME: 'db', D1_DATABASE_ID: '0123abcd-0000-4000-8000-0123456789ab', ALLOWED_ORIGINS: 'https://a.example' };
  assert.throws(() => buildConfig(base, { ...ok, ALLOWED_ORIGINS: '' }));
  assert.throws(() => buildConfig(base, { ...ok, ALLOWED_ORIGINS: 'http://a.example' }));
  assert.throws(() => buildConfig(base, { ...ok, ALLOWED_ORIGINS: 'https://a.example/"\nx = 1' }));
  assert.throws(() => buildConfig(base, { ...ok, D1_DATABASE_ID: 'not-an-id' }));
  assert.throws(() => buildConfig(base, { ...ok, RETENTION_MONTHS: '24; drop' }));
});
