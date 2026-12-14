// Entry point so that `node --test worker/test/` works on Node versions that
// treat a directory argument as a module path rather than a test folder.
// Each *.test.mjs file in this directory is imported here; add new ones below.
import('./worker.test.mjs');
import('./ci-config.test.mjs');
