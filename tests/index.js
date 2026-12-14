// Entry point for `node --test tests/`. On Node 22 and later a directory
// argument is loaded as a module instead of being expanded, so this file
// imports every *.test.mjs file in this directory.
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
for (const f of readdirSync(here).filter((n) => n.endsWith('.test.mjs')).sort()) {
  await import(pathToFileURL(join(here, f)).href);
}
