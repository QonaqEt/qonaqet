#!/usr/bin/env node
// İstifadə: node tools/openapi-gen/src/cli.ts --input <openapi.json> --output <qovluq>
// Node 22.18+ TypeScript-i birbaşa işlədir (type stripping); xarici asılılıq yoxdur.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { generate } from './generate.ts';
import type { OpenApiDocument } from './openapi.ts';

function arg(name: string): string {
  const i = process.argv.indexOf(name);
  const value = i >= 0 ? process.argv[i + 1] : undefined;
  if (!value) {
    console.error(`istifadə: cli.ts --input <openapi.json> --output <qovluq>  (${name} yoxdur)`);
    process.exit(2);
  }
  return value;
}

const input = arg('--input');
const output = arg('--output');
const document = JSON.parse(readFileSync(input, 'utf8')) as OpenApiDocument;
const files = generate(document);

// Çıxış qovluğu tam generasiya olunur (və .gitignore-dadır): köhnə fayllar qalmasın.
mkdirSync(output, { recursive: true });
for (const name of readdirSync(output)) rmSync(join(output, name), { recursive: true });
for (const file of files) writeFileSync(join(output, file.path), file.content, 'utf8');
console.error(`openapi-gen: ${files.length} fayl → ${output}`);
