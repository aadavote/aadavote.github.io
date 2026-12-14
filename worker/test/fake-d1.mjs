// A small stand-in for the Cloudflare D1 binding, backed by Node's built-in
// SQLite module (node:sqlite). It implements only what the Worker uses:
// prepare(sql).bind(...).run() / .all() / .first().
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA_PATH = fileURLToPath(new URL('../schema.sql', import.meta.url));

export function createFakeD1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(SCHEMA_PATH, 'utf8'));
  return {
    db,
    prepare(sql) {
      const stmt = db.prepare(sql);
      let params = [];
      const api = {
        bind(...args) {
          params = args;
          return api;
        },
        async run() {
          const r = stmt.run(...params);
          return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
        },
        async all() {
          return { success: true, results: stmt.all(...params), meta: {} };
        },
        async first() {
          return stmt.get(...params) ?? null;
        },
      };
      return api;
    },
    rows() {
      return db.prepare('SELECT * FROM events ORDER BY id').all();
    },
    insertRaw(row) {
      const cols = Object.keys(row);
      db.prepare(`INSERT INTO events (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
        .run(...cols.map((c) => row[c]));
    },
  };
}
