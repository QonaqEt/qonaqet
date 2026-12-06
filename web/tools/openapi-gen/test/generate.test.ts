import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { generate } from '../src/generate.ts';
import type { OpenApiDocument } from '../src/openapi.ts';

const fixture = JSON.parse(readFileSync(new URL('./fixture.json', import.meta.url), 'utf8')) as OpenApiDocument;
const files = new Map(generate(fixture).map((f) => [f.path, f.content]));
const models = files.get('models.ts')!;
const things = files.get('things.api.ts')!;

test('fayl dəsti: modellər, tag başına servis, index', () => {
  assert.deepEqual([...files.keys()], ['models.ts', 'files.api.ts', 'thing-reports.api.ts', 'things.api.ts', 'index.ts']);
  assert.match(files.get('index.ts')!, /export \{ ThingsApi \} from '\.\/things\.api';/);
  assert.match(files.get('index.ts')!, /export \* from '\.\/models';/);
});

test('obyekt sxemi interface olur; null qəbul edən və required olmayan xassə istəyə bağlıdır', () => {
  assert.match(models, /\/\*\* Bir şey\. \*\/\nexport interface ThingDto \{/);
  assert.match(models, /  id: string;/);
  assert.match(models, /  note\?: string \| null;/);
  assert.match(models, /  tags: string\[\];/);
  assert.match(models, /  meta\?: Record<string, number>;/);
  assert.match(models, /  parent\?: ThingDto \| null;/);
  assert.match(models, /  "x-raw"\?: boolean;/);
});

test('.NET-in "integer|string" rəqəmləri number olur', () => {
  assert.match(models, /  priceQepik: number;/);
});

test('adlı enum literal birləşməsidir, null daxil deyil', () => {
  assert.match(models, /export type ThingKind = "Small" \| "Large";/);
});

test('generic sxem adı təmizlənir', () => {
  assert.match(models, /export interface Envelope \{\n  items\?: unknown\[\];\n\}/);
});

test('path parametri kodlanır, query parametrləri seçilir, cavab tipi sxemdən gəlir', () => {
  assert.match(things, /get\(params: \{\n    thingId: string;\n    include\?: string\[\] \| null;\n  \}, options\?: ApiRequestOptions\): Observable<ThingDto>/);
  assert.match(things, /url: `\$\{this\.baseUrl\}\/api\/v1\/things\/\$\{encodeURIComponent\(String\(params\["thingId"\]\)\)\}`/);
  assert.match(things, /query: pick\(params, \["include"\]\)/);
  assert.match(things, /import type \{ CreateThingRequest, ThingDto, ThingKind \} from '\.\/models';/);
});

test('204 → void, sxemsiz 200 → unknown, gövdə tipi', () => {
  assert.match(things, /delete\(params: \{\n    thingId: string;\n  \}, options\?: ApiRequestOptions\): Observable<void>/);
  assert.match(things, /responseType: 'none'/);
  assert.match(things, /list\(params\?: \{[\s\S]*?page\?: number;[\s\S]*?kind\?: ThingKind;[\s\S]*?\}, options\?: ApiRequestOptions\): Observable<unknown>/);
  assert.match(things, /create\(body: CreateThingRequest, options\?: ApiRequestOptions\): Observable<string>/);
});

test('fayl cavabı Blob, multipart gövdə FormData; operationId yoxdursa addan', () => {
  const reports = files.get('thing-reports.api.ts')!;
  assert.match(reports, /getApiV1ThingsExportCsv\(options\?: ApiRequestOptions\): Observable<Blob>/);
  assert.match(reports, /responseType: 'blob'/);
  assert.doesNotMatch(reports, /pick/);
  assert.match(files.get('files.api.ts')!, /upload\(body\?: FormData, options\?: ApiRequestOptions\)/);
});

test('OpenAPI 3 olmayan sənəd rədd edilir', () => {
  assert.throws(() => generate({ openapi: '2.0' } as OpenApiDocument), /OpenAPI 3\.x/);
});

test('eyni tip adına düşən sxemlər xəta verir', () => {
  const doc = { openapi: '3.1.0', components: { schemas: { 'a-b': {}, AB: {} } } } as OpenApiDocument;
  assert.throws(() => generate(doc), /eyni tip adını/);
});

test('yoldakı \\, ` və $ şablon sətrində qaçırılır', () => {
  const doc = {
    openapi: '3.1.0',
    paths: { '/x\\y`z$/{id}': { get: { tags: ['T'], operationId: 'T_Get', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '204': {} } } } },
  } as unknown as OpenApiDocument;
  const source = generate(doc).find((f) => f.path === 't.api.ts')!.content;
  const url = /url: (`.*`), responseType/.exec(source)![1]!;
  const render = new Function('params', `return ${url.replace('${this.baseUrl}', '')};`) as (p: unknown) => string;
  assert.deepEqual(render({ id: 'a/b' }), '/x\\y`z$/a%2Fb');
});
