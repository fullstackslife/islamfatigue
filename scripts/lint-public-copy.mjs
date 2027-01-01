// Scans src/ and public/ for em dashes (U+2014) and for the other brand word
// that must not appear in public copy or UI strings.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

const ROOTS = ['src', 'public'];
const TEXT_EXTENSIONS = new Set([
  '.astro',
  '.md',
  '.mdx',
  '.ts',
  '.js',
  '.mjs',
  '.json',
  '.css',
  '.html',
  '.txt',
  '.xml',
  '.svg',
  '.yml',
  '.yaml',
]);

const FORBIDDEN_WORD = /fullstacks/i;
const EM_DASH = '\u2014';
const hits = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const info = statSync(full);
    if (info.isDirectory()) {
      walk(full);
      continue;
    }
    if (!TEXT_EXTENSIONS.has(extname(full).toLowerCase())) continue;
    const lines = readFileSync(full, 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      const lineNo = index + 1;
      if (line.includes(EM_DASH)) {
        hits.push(`${full}:${lineNo}: em dash (U+2014) is not allowed`);
      }
      if (FORBIDDEN_WORD.test(line)) {
        hits.push(`${full}:${lineNo}: forbidden brand word in public copy`);
      }
    });
  }
}

for (const root of ROOTS) {
  walk(root);
}

if (hits.length > 0) {
  console.error('Public copy lint failed:');
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}

console.log('Public copy lint passed: no em dashes and no forbidden brand word in src/ or public/.');
