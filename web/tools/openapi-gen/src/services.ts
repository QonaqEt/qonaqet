// Əməliyyatlar → tag üzrə Angular `HttpClient` servisləri.
import type { HttpMethod, Operation, Parameter, PathItem, RequestBody, Response, Schema } from './openapi.ts';
import { HTTP_METHODS } from './openapi.ts';
import { camelCase, kebabCase, pascalCase, propertyKey } from './names.ts';
import { isNullable, refName, tsType } from './types.ts';

export interface ServiceFile {
  className: string;
  fileName: string;
  content: string;
}

interface OperationModel {
  method: HttpMethod;
  path: string;
  name: string;
  op: Operation;
  params: Parameter[];
}

const JSON_TYPES = ['application/json', 'text/json', 'application/*+json'];

function isJson(contentType: string): boolean {
  return JSON_TYPES.includes(contentType) || /\+json$/.test(contentType);
}

function mergeParameters(item: PathItem, op: Operation): Parameter[] {
  const byKey = new Map<string, Parameter>();
  for (const p of [...(item.parameters ?? []), ...(op.parameters ?? [])]) byKey.set(`${p.in}:${p.name}`, p);
  return [...byKey.values()].filter((p) => p.in !== 'cookie');
}

function operationName(method: HttpMethod, path: string, op: Operation): string {
  if (op.operationId) {
    // `Controller_Action` → `action`; operationId-də nöqtə/alt xətt yoxdursa tam ad.
    const parts = op.operationId.split(/[_.]/);
    return camelCase(parts[parts.length - 1]!);
  }
  return camelCase(`${method} ${path.replace(/\{([^}]+)\}/g, 'by $1')}`);
}

/** Sorğu gövdəsi: JSON tipi, multipart/form → `FormData`. */
function bodyType(body: RequestBody | undefined, refs: Set<string>): { type: string; required: boolean } | null {
  if (!body?.content) return null;
  const entries = Object.entries(body.content);
  if (entries.length === 0) return null;
  const json = entries.find(([type]) => isJson(type));
  if (json) {
    collectRefs(json[1].schema, refs);
    const type = tsType(json[1].schema);
    return { type, required: body.required === true && !isNullable(json[1].schema) };
  }
  return { type: 'FormData', required: body.required === true };
}

type ResponseKind = 'json' | 'blob' | 'text' | 'none';

function successResponse(op: Operation): Response | undefined {
  const codes = Object.keys(op.responses ?? {}).filter((c) => /^2/.test(c)).sort();
  return codes.length ? op.responses![codes[0]!] : undefined;
}

function responseType(op: Operation, refs: Set<string>): { type: string; kind: ResponseKind } {
  const codes = Object.keys(op.responses ?? {}).filter((c) => /^2/.test(c));
  if (codes.length > 0 && codes.every((c) => c === '204')) return { type: 'void', kind: 'none' };
  const response = successResponse(op);
  const entries = Object.entries(response?.content ?? {});
  if (entries.length === 0) {
    // Sxem yoxdur (backend `ProducesResponseType` yazmayıb): tip `unknown`-dur, JSON kimi oxunur.
    return { type: 'unknown', kind: 'json' };
  }
  const json = entries.find(([type]) => isJson(type));
  if (json) {
    collectRefs(json[1].schema, refs);
    return { type: tsType(json[1].schema), kind: 'json' };
  }
  if (entries.some(([type]) => type.startsWith('text/') && type !== 'text/csv')) return { type: 'string', kind: 'text' };
  return { type: 'Blob', kind: 'blob' };
}

export function collectRefs(schema: Schema | undefined, refs: Set<string>): void {
  if (!schema) return;
  if (schema.$ref) refs.add(refName(schema.$ref));
  for (const s of [schema.items, ...(schema.oneOf ?? []), ...(schema.anyOf ?? []), ...(schema.allOf ?? [])]) collectRefs(s, refs);
  for (const s of Object.values(schema.properties ?? {})) collectRefs(s, refs);
  if (typeof schema.additionalProperties === 'object') collectRefs(schema.additionalProperties, refs);
}

function paramsType(params: Parameter[], refs: Set<string>): string {
  const lines = params.map((p) => {
    collectRefs(p.schema, refs);
    const optional = p.in !== 'path' && !p.required;
    const doc = p.description ? `    /** ${p.description.replace(/\*\//g, '*\\/')} */\n` : '';
    return `${doc}    ${propertyKey(p.name)}${optional ? '?' : ''}: ${tsType(p.schema, '    ')};`;
  });
  return `{\n${lines.join('\n')}\n  }`;
}

function urlExpression(path: string, params: Parameter[]): string {
  const pathParams = new Set(params.filter((p) => p.in === 'path').map((p) => p.name));
  // Literal hissələr şablon sətri üçün qaçırılır (`\\`, `` ` ``, `${`); `{ad}` parametrləri kodlanır.
  const literal = (text: string) => text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  const parts = path.split(/(\{[^}]+\})/).map((part) => {
    const match = /^\{([^}]+)\}$/.exec(part);
    if (!match) return literal(part);
    const name = match[1]!;
    if (!pathParams.has(name)) throw new Error(`${path}: path parametri təsvir olunmayıb: ${name}`);
    return `\${encodeURIComponent(String(params[${JSON.stringify(name)}]))}`;
  });
  return `\`\${this.baseUrl}${parts.join('')}\``;
}

function pick(params: Parameter[], location: Parameter['in']): string {
  const names = params.filter((p) => p.in === location).map((p) => JSON.stringify(p.name));
  return names.length ? `pick(params, [${names.join(', ')}])` : '';
}

function methodSource(model: OperationModel, refs: Set<string>): string {
  const { op, params } = model;
  const args: string[] = [];
  if (params.length) {
    const allOptional = params.every((p) => p.in !== 'path' && !p.required);
    args.push(`params${allOptional ? '?' : ''}: ${paramsType(params, refs)}`);
  }
  const body = bodyType(op.requestBody, refs);
  if (body) args.push(`body${body.required ? '' : '?'}: ${body.type}`);
  args.push('options?: ApiRequestOptions');

  const response = responseType(op, refs);
  const query = pick(params, 'query');
  const headers = pick(params, 'header');
  const call = [
    `method: '${model.method.toUpperCase()}'`,
    `url: ${urlExpression(model.path, params)}`,
    query ? `query: ${query}` : '',
    headers ? `headers: ${headers}` : '',
    body ? 'body' : '',
    `responseType: '${response.kind}'`,
    'options',
  ].filter(Boolean);

  const docLines = [op.summary, op.description, `\`${model.method.toUpperCase()} ${model.path}\``].filter(Boolean) as string[];
  if (op.deprecated) docLines.push('@deprecated');
  const doc = `  /**\n${docLines.map((l) => `   * ${l.replace(/\*\//g, '*\\/')}`).join('\n')}\n   */\n`;
  return (
    `${doc}  ${model.name}(${args.join(', ')}): Observable<${response.type}> {\n` +
    `    return send<${response.type}>(this.http, { ${call.join(', ')} });\n  }`
  );
}

export function generateServices(paths: Record<string, PathItem>): ServiceFile[] {
  const byTag = new Map<string, OperationModel[]>();
  for (const [path, item] of Object.entries(paths)) {
    for (const method of HTTP_METHODS) {
      const op = item[method];
      if (!op) continue;
      const tag = op.tags?.[0] ?? 'Default';
      const list = byTag.get(tag) ?? [];
      list.push({ method, path, op, params: mergeParameters(item, op), name: operationName(method, path, op) });
      byTag.set(tag, list);
    }
  }

  const files: ServiceFile[] = [];
  for (const tag of [...byTag.keys()].sort()) {
    const models = byTag.get(tag)!;
    const used = new Map<string, number>();
    for (const m of models) {
      const count = used.get(m.name) ?? 0;
      used.set(m.name, count + 1);
      if (count > 0) m.name = `${m.name}${count + 1}`;
    }
    const refs = new Set<string>();
    const methods = models.map((m) => methodSource(m, refs));
    const runtime = ['ApiRequestOptions', ...(methods.some((m) => m.includes('pick(')) ? ['pick'] : []), 'send'];
    const className = `${pascalCase(tag)}Api`;
    const imports = [...refs].sort();
    const content = [
      "import { HttpClient } from '@angular/common/http';",
      "import { Injectable, inject } from '@angular/core';",
      "import { Observable } from 'rxjs';",
      "import { API_BASE_URL } from '../lib/config';",
      `import { ${runtime.join(', ')} } from '../lib/runtime';`,
      imports.length ? `import type { ${imports.join(', ')} } from './models';` : '',
      '',
      `/** \`${tag}\` əməliyyatları. */`,
      "@Injectable({ providedIn: 'root' })",
      `export class ${className} {`,
      '  private readonly http = inject(HttpClient);',
      '  private readonly baseUrl = inject(API_BASE_URL);',
      '',
      methods.join('\n\n'),
      '}',
      '',
    ]
      .filter((line, i, all) => !(line === '' && all[i - 1] === ''))
      .join('\n');
    files.push({ className, fileName: `${kebabCase(tag)}.api.ts`, content });
  }
  return files;
}
