// Checks that sw.js lists every file the site serves, and nothing that's gone.
// Run from the project folder:  node tools/check-offline.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const served = /\.(html|css|js|mjs|wasm|svg|webmanifest|png)$/;
const skip = new Set(['.git', 'tools']);   // top-level folders that aren't part of the site

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    if (dir === root && skip.has(n)) return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [relative(root, p).split(sep).join('/')];
  });
}

const files = walk(root).filter((f) => served.test(f) && f !== 'sw.js');
const listed = [...readFileSync(join(root, 'sw.js'), 'utf8').matchAll(/^\s+'([^']+)',$/gm)].map((m) => m[1]).filter((f) => f !== './');
const missing = files.filter((f) => !listed.includes(f));
const extra = listed.filter((f) => !files.includes(f));
if (missing.length) console.log('Not in sw.js FILES:', missing.join(', '));
if (extra.length) console.log('In sw.js but not on disk:', extra.join(', '));
if (!missing.length && !extra.length) console.log(`OK: sw.js lists all ${files.length} files.`);
process.exit(missing.length || extra.length ? 1 : 0);
