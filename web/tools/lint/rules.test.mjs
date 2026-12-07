import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkAngularJson, checkFile } from './rules.mjs';

const rules = (path, text) => checkFile(path, text).map((f) => f.rule);

test('hard-code hex rəngi tutur, token-i buraxır', () => {
  assert.deepEqual(rules('a.css', '.x { color: #E8475F; }'), ['no-hex-color']);
  assert.deepEqual(rules('a.css', '.x { color: var(--qn-color-brand-nar); }'), []);
  assert.deepEqual(rules('a.html', '<p>&#8364;</p>'), []);
});

test('rgb()/hsl() rənglərini tutur', () => {
  assert.deepEqual(rules('a.ts', "styles: '.x { background: rgba(0, 0, 0, 0.5) }'"), ['no-color-function']);
});

test('şrift yalnız token-dən', () => {
  assert.deepEqual(rules('a.css', 'body { font-family: Arial; }'), ['no-font-literal']);
  assert.deepEqual(rules('a.css', 'body { font-family: var(--qn-font-family-ui), system-ui; }'), []);
  // @font-face şriftin adını elan edir: icazəlidir, blokdan sonrakı istifadə isə yenə yoxlanılır.
  assert.deepEqual(rules('a.css', "@font-face {\n  font-family: 'Manrope';\n  src: url('/f.woff2');\n}\nb { font-family: Arial; }"), ['no-font-literal']);
});

test('köhnə struktur direktivləri və NgModule', () => {
  assert.deepEqual(rules('a.html', '<p *ngIf="x"></p>'), ['new-control-flow']);
  assert.deepEqual(rules('a.ts', "import { NgModule } from '@angular/core';"), ['standalone-only']);
  assert.deepEqual(rules('a.ts', 'standalone: false,'), ['standalone-only']);
});

test('zone.js qadağandır', () => {
  assert.deepEqual(rules('a.ts', "import 'zone.js';"), ['zoneless']);
  const json = { projects: { a: { projectType: 'application', architect: { build: { options: { polyfills: ['zone.js'], styles: ['projects/design-tokens/src/styles.css'] } } } } } };
  assert.deepEqual(checkAngularJson(json).map((f) => f.rule), ['zoneless']);
});

test('app design-tokens stillərini daxil etməlidir', () => {
  const json = { projects: { a: { projectType: 'application', architect: { build: { options: { styles: [] } } } } } };
  assert.deepEqual(checkAngularJson(json).map((f) => f.rule), ['design-tokens']);
});

test('spec fayllarında rəng yoxlanmır', () => {
  assert.deepEqual(rules('a.spec.ts', "expect(x).toBe('#fff')"), []);
});
