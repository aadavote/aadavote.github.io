// Writes worker/wrangler.ci.toml for a deployment run, so that no account-specific
// value is ever committed. Used by .github/workflows/deploy-worker.yml.
//
// Environment:
//   D1_DATABASE_NAME, D1_DATABASE_ID   the database to bind as DB (required)
//   ALLOWED_ORIGINS                    comma-separated site origins (required)
//   RETENTION_MONTHS, MIN_CELL         optional overrides of the defaults in wrangler.toml
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

function tomlString(value) {
  return JSON.stringify(String(value)); // TOML basic strings accept JSON string escapes
}

export function buildConfig(base, env) {
  const required = ['D1_DATABASE_NAME', 'D1_DATABASE_ID', 'ALLOWED_ORIGINS'];
  for (const key of required) {
    if (!env[key] || !String(env[key]).trim()) throw new Error(`${key} is not set`);
  }
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(env.D1_DATABASE_NAME)) throw new Error('D1_DATABASE_NAME is not a valid name');
  if (!/^[0-9a-f-]{32,36}$/i.test(env.D1_DATABASE_ID)) throw new Error('D1_DATABASE_ID is not a valid id');
  const origins = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  for (const o of origins) {
    if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(o)) throw new Error(`ALLOWED_ORIGINS entry is not an https origin: ${o}`);
  }
  const vars = { ALLOWED_ORIGINS: origins.join(',') };
  if (env.RETENTION_MONTHS) {
    if (!/^\d{1,3}$/.test(env.RETENTION_MONTHS)) throw new Error('RETENTION_MONTHS must be a whole number');
    vars.RETENTION_MONTHS = env.RETENTION_MONTHS;
  }
  if (env.MIN_CELL) {
    if (!/^\d{1,4}$/.test(env.MIN_CELL)) throw new Error('MIN_CELL must be a whole number');
    vars.MIN_CELL = env.MIN_CELL;
  }
  let out = base;
  for (const [key, value] of Object.entries(vars)) {
    const re = new RegExp(`^${key}\\s*=.*$`, 'm');
    if (!re.test(out)) throw new Error(`${key} not found in wrangler.toml [vars]`);
    out = out.replace(re, `${key} = ${tomlString(value)}`);
  }
  out = `${out.trimEnd()}\n\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = ${tomlString(env.D1_DATABASE_NAME)}\ndatabase_id = ${tomlString(env.D1_DATABASE_ID)}\n`;
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const base = readFileSync(here('./wrangler.toml'), 'utf8');
  writeFileSync(here('./wrangler.ci.toml'), buildConfig(base, process.env));
  process.stdout.write('wrote worker/wrangler.ci.toml\n');
}
