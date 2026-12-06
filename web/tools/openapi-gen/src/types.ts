// OpenAPI sxemi → TypeScript tip ifadəsi.
import type { Schema } from './openapi.ts';
import { propertyKey, typeName } from './names.ts';

const REF_PREFIX = '#/components/schemas/';

export function refName(ref: string): string {
  if (!ref.startsWith(REF_PREFIX)) {
    throw new Error(`dəstəklənməyən $ref: ${ref} (yalnız ${REF_PREFIX}…)`);
  }
  return typeName(decodeURIComponent(ref.slice(REF_PREFIX.length)));
}

function literal(value: unknown): string {
  return value === null ? 'null' : JSON.stringify(value);
}

function union(parts: string[]): string {
  // `null` həmişə sonda: `string | null`.
  const unique = [...new Set(parts)].sort((a, b) => Number(a === 'null') - Number(b === 'null'));
  if (unique.includes('unknown')) return 'unknown';
  return unique.length === 0 ? 'never' : unique.join(' | ');
}

function wrapForArray(type: string): string {
  return /[|&\s]/.test(type) && !/^\{[\s\S]*\}$/.test(type) ? `(${type})[]` : `${type}[]`;
}

/** Sxemin `null` qəbul etməsi (3.1 `type: [.., "null"]`, 3.0 `nullable`, `oneOf: [{type: null}, …]`). */
export function isNullable(schema: Schema | undefined): boolean {
  if (!schema) return false;
  if (schema.nullable) return true;
  if (Array.isArray(schema.type) && schema.type.includes('null')) return true;
  if (schema.type === 'null') return true;
  if (schema.enum?.includes(null)) return true;
  return (schema.oneOf ?? schema.anyOf ?? []).some((s) => isNullable(s));
}

/**
 * .NET rəqəmləri sətirdən də oxuyur və sxemdə `type: ["integer", "string"]` + `pattern` yazır.
 * Server həmişə rəqəm göndərir, ona görə `string` atılır.
 */
function primitiveTypes(schema: Schema): string[] {
  const types = Array.isArray(schema.type) ? [...schema.type] : schema.type ? [schema.type] : [];
  const numeric = types.includes('integer') || types.includes('number');
  return numeric && types.includes('string') ? types.filter((t) => t !== 'string') : types;
}

export function tsType(schema: Schema | undefined, indent = ''): string {
  if (!schema) return 'unknown';
  if (schema.$ref) return refName(schema.$ref);
  if ('const' in schema) return literal(schema.const);
  if (schema.enum) return union(schema.enum.map(literal));
  if (schema.oneOf || schema.anyOf) {
    const members = (schema.oneOf ?? schema.anyOf)!.map((s) => tsType(s, indent));
    return union(isNullable(schema) && !members.includes('null') ? [...members, 'null'] : members);
  }
  if (schema.allOf) {
    const parts = schema.allOf.map((s) => tsType(s, indent));
    return parts.length === 1 ? parts[0]! : parts.map((p) => (p.includes('|') ? `(${p})` : p)).join(' & ');
  }

  const types = primitiveTypes(schema);
  if (types.length === 0) {
    return schema.properties || schema.additionalProperties ? objectType(schema, indent) : 'unknown';
  }
  const mapped = types.map((type) => {
    switch (type) {
      case 'string':
        return schema.format === 'binary' ? 'Blob' : 'string';
      case 'integer':
      case 'number':
        return 'number';
      case 'boolean':
        return 'boolean';
      case 'null':
        return 'null';
      case 'array':
        return wrapForArray(tsType(schema.items, indent));
      case 'object':
        return objectType(schema, indent);
      default:
        return 'unknown';
    }
  });
  if (schema.nullable && !mapped.includes('null')) mapped.push('null');
  return union(mapped);
}

/** Xassə: `required`-də deyilsə və ya null qəbul edirsə istəyə bağlıdır (`?`). */
export function propertyLines(schema: Schema, indent: string): string[] {
  const required = new Set(schema.required ?? []);
  const lines: string[] = [];
  for (const [name, prop] of Object.entries(schema.properties ?? {})) {
    const optional = !required.has(name) || isNullable(prop);
    if (prop.description || prop.deprecated) {
      lines.push(`${indent}/** ${[prop.deprecated ? '@deprecated' : '', prop.description ?? ''].filter(Boolean).join(' ').replace(/\*\//g, '*\\/')} */`);
    }
    lines.push(`${indent}${propertyKey(name)}${optional ? '?' : ''}: ${tsType(prop, indent)};`);
  }
  return lines;
}

function objectType(schema: Schema, indent: string): string {
  const inner = `${indent}  `;
  const lines = propertyLines(schema, inner);
  const extra = schema.additionalProperties;
  const record = extra === undefined || extra === false ? null : `Record<string, ${extra === true ? 'unknown' : tsType(extra, inner)}>`;
  if (lines.length === 0) return record ?? 'Record<string, unknown>';
  const literalType = `{\n${lines.join('\n')}\n${indent}}`;
  return record ? `${literalType} & ${record}` : literalType;
}

/** Komponent sxemi üçün deklarasiya: obyekt → interface, qalanı → type alias. */
export function declaration(name: string, schema: Schema): string {
  const doc = schema.description ? `/** ${schema.description.replace(/\*\//g, '*\\/')} */\n` : '';
  const isPlainObject =
    !schema.$ref && !schema.allOf && !schema.oneOf && !schema.anyOf && !schema.enum &&
    (schema.type === 'object' || (!schema.type && !!schema.properties)) &&
    !schema.additionalProperties;
  if (isPlainObject) {
    const lines = propertyLines(schema, '  ');
    return `${doc}export interface ${name} {\n${lines.join('\n')}${lines.length ? '\n' : ''}}`;
  }
  if (schema.enum) {
    // Adlı enum-da null saxlanmır: null-luq istifadə yerində (`T | null`) ifadə olunur.
    const values = schema.enum.filter((v) => v !== null);
    return `${doc}export type ${name} = ${union(values.map(literal))};`;
  }
  return `${doc}export type ${name} = ${tsType(schema)};`;
}
