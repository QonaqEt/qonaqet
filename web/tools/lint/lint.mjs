#!/usr/bin/env node
// `npm run lint`: öz qaydalarımız (tools/lint/rules.mjs). Xarici asılılıq yoxdur.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAngularJson, checkFile } from './rules.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const SKIP = new Set(['node_modules', 'generated', 'dist', '.angular']);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (/\.(ts|css|scss|html)$/.test(name)) yield full;
  }
}

let count = 0;
const report = (file, f) => {
  count++;
  console.error(`${file}${f.line ? `:${f.line}` : ''}  [${f.rule}]  ${f.message}`);
};

for (const file of walk(join(root, 'projects'))) {
  for (const f of checkFile(file, readFileSync(file, 'utf8'))) report(relative(root, file), f);
}
for (const f of checkAngularJson(JSON.parse(readFileSync(join(root, 'angular.json'), 'utf8')))) {
  report('angular.json', f);
}

if (count > 0) {
  console.error(`\nlint: ${count} problem`);
  process.exit(1);
}
console.log('lint: problem yoxdur');
